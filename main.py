import os
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

import httpx
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

DEFAULT_INSTANSI_CD = os.getenv("DEFAULT_INSTANSI_CD", "20020")
DETAIL_PAGE_URL = "https://data.bantulkab.go.id/search/detail"
TAHUN_LIST = [2024, 2025, 2026]
FIELD_MAGNITUDO = [
    "m_bawah_2",
    "m_2_3",
    "m_3_4",
    "m_4_5",
    "m_atas_5",
]
NAMA_SUMBER = "Sedata Sebantul — BMKG Stasiun Geofisika DIY"
CODE_PATTERN = re.compile(r"^9\.24\.0002(?:\.\d{3})?(?:\.\d{2})?$")

# Kebijakan untuk bulan yang total bulanannya ada (>0) tetapi SELURUH rincian magnitudonya kosong di
# sumber (contoh: Juli 2024). "1" (bawaan): data tetap dipublikasikan, rincian bulan itu ditandai tidak
# tersedia (null) dan TIDAK pernah diisi nol atau angka perkiraan. "0": perilaku ketat seperti
# sebelumnya (validasi gagal, HTTP 503). Bisa diatur lewat file .env: IZINKAN_RINCIAN_KOSONG=0
IZINKAN_RINCIAN_KOSONG = os.getenv("IZINKAN_RINCIAN_KOSONG", "1").strip().lower() not in {"0", "false", "no", "tidak"}
BULAN_INDONESIA = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]

app = FastAPI(title="API Sedata Sebantul - Data Terverifikasi")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TableParser(HTMLParser):
    """Mengambil teks sel dari tabel HTML, termasuk teks di dalam elemen bertingkat."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows = []
        self.current_row = None
        self.current_cell = None
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in {"script", "style", "noscript"}:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag == "tr":
            # Tutup baris sebelumnya jika HTML sumber tidak rapi.
            if self.current_row is not None:
                self._finish_row()
            self.current_row = []
        elif tag in {"td", "th"} and self.current_row is not None:
            # Simpan sel sebelumnya bila markup tidak menutupnya dengan benar.
            if self.current_cell is not None:
                self._finish_cell()
            self.current_cell = []
        elif tag == "br" and self.current_cell is not None:
            self.current_cell.append(" ")

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in {"script", "style", "noscript"}:
            if self.skip_depth:
                self.skip_depth -= 1
            return
        if self.skip_depth:
            return
        if tag in {"td", "th"} and self.current_row is not None:
            self._finish_cell()
        elif tag == "tr" and self.current_row is not None:
            self._finish_row()

    def handle_data(self, data):
        if self.skip_depth == 0 and self.current_cell is not None:
            self.current_cell.append(data)

    def _finish_cell(self):
        if self.current_cell is None or self.current_row is None:
            return
        value = " ".join("".join(self.current_cell).replace("\xa0", " ").split())
        self.current_row.append(value)
        self.current_cell = None

    def _finish_row(self):
        if self.current_cell is not None:
            self._finish_cell()
        if self.current_row:
            self.rows.append(self.current_row)
        self.current_row = None


class VisibleTextParser(HTMLParser):
    """Mengumpulkan teks halaman yang terlihat untuk label pemutakhiran."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag.lower() in {"script", "style", "noscript"}:
            self.skip_depth += 1

    def handle_endtag(self, tag):
        if tag.lower() in {"script", "style", "noscript"} and self.skip_depth:
            self.skip_depth -= 1

    def handle_data(self, data):
        if self.skip_depth == 0:
            text = " ".join(data.split())
            if text:
                self.parts.append(text)


def bersihkan_angka(value):
    """Mengubah format angka Indonesia ke int; nilai kosong tetap None."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return int(value)

    text = str(value).strip().replace("\xa0", "").replace(" ", "")
    if not text or text.lower() in {"n/a", "-", "—", "–"}:
        return None

    try:
        if "," in text:
            # Format Indonesia, misalnya 1.235,00 atau 58,00.
            text = text.replace(".", "").replace(",", ".")
        elif re.fullmatch(r"\d{1,3}(?:\.\d{3})+", text):
            # Bilangan ribuan tanpa desimal, misalnya 1.235.
            text = text.replace(".", "")
        return int(float(text))
    except (ValueError, TypeError):
        return None


def int_atau_none(value):
    """Nilai yang tidak tersedia di sumber tetap None (JSON null); tidak pernah dijadikan 0."""
    return None if value is None else int(value)


def ambil_label_pemutakhiran(html):
    parser = VisibleTextParser()
    parser.feed(html)
    visible_text = " ".join(parser.parts)
    match = re.search(
        r"\b\d+\s+(?:detik|menit|jam|hari|minggu|bulan|tahun)\s+yang\s+lalu\b",
        visible_text,
        flags=re.IGNORECASE,
    )
    return match.group(0) if match else "Label pemutakhiran tidak ditemukan di halaman sumber"


def deteksi_kolom_tahun(table_rows):
    """Cari baris header yang memuat 2024, 2025, dan 2026 secara eksplisit."""
    target = set(TAHUN_LIST)
    for row_index, cells in enumerate(table_rows):
        found = {}
        for col_index, cell in enumerate(cells):
            match = re.fullmatch(r"\s*(20\d{2})\s*", cell)
            if match:
                year = int(match.group(1))
                if year in target:
                    found[year] = col_index
        if set(found) == target:
            return found, row_index, True

    return {2024: 3, 2025: 4, 2026: 5}, None, False


def ambil_data_dari_halaman(html):
    """Parse indikator dengan menangani baris tabel duplikat/kolom bergeser.

    Halaman Sedata dapat memuat representasi baris yang sama lebih dari sekali.
    Karena itu, jangan langsung menimpa data lama dengan kemunculan terakhir.
    Pilih kandidat baris yang paling banyak memiliki nilai tahun numerik.
    """
    parser = TableParser()
    parser.feed(html)
    year_columns, header_row_index, header_detected = deteksi_kolom_tahun(parser.rows)

    candidates_by_id = {}
    duplicate_ids = []
    ignored_code_rows = []

    def build_index_candidates(code_index, cells):
        # Urutan prioritas: posisi relatif terhadap kode, lalu posisi header global,
        # lalu tiga sel paling kanan. Penilaian kelengkapan menentukan pilihan akhir.
        proposals = []
        relative = {year: code_index + 3 + offset for offset, year in enumerate(TAHUN_LIST)}
        proposals.append(("relatif_terhadap_kode", relative, 3))
        proposals.append(("header_global", year_columns, 2))
        if len(cells) >= 3:
            tail_start = len(cells) - 3
            tail = {year: tail_start + offset for offset, year in enumerate(TAHUN_LIST)}
            proposals.append(("tiga_sel_terakhir", tail, 1))

        # Hilangkan proposal dengan indeks identik agar diagnosis lebih bersih.
        unique = []
        seen = set()
        for label, mapping, priority in proposals:
            key = tuple(mapping.get(year) for year in TAHUN_LIST)
            if key not in seen:
                seen.add(key)
                unique.append((label, mapping, priority))
        return unique

    for row_index, cells in enumerate(parser.rows):
        if not cells:
            continue

        code_index = next(
            (i for i, cell in enumerate(cells[:4]) if CODE_PATTERN.fullmatch(cell.strip())),
            None,
        )
        if code_index is None:
            continue

        code = cells[code_index].strip()
        # Baris metadata seperti ['Kode', ':', '9.24.0002'] bukan baris indikator.
        # Baris data harus memiliki nama, satuan, dan setidaknya satu sel angka.
        name_index = code_index + 1
        unit_index = code_index + 2
        if len(cells) <= unit_index:
            ignored_code_rows.append({"row_index": row_index, "code": code, "reason": "baris metadata/tidak memiliki kolom nama dan satuan"})
            continue

        best = None
        for mapping_name, mapping, priority in build_index_candidates(code_index, cells):
            parsed = {}
            for year in TAHUN_LIST:
                column_index = mapping.get(year)
                raw = cells[column_index] if column_index is not None and column_index < len(cells) else None
                parsed[year] = bersihkan_angka(raw)

            valid_count = sum(value is not None for value in parsed.values())
            # Lengkap lebih penting daripada sekadar banyak angka; prioritas hanya
            # dipakai sebagai pemutus seri setelah jumlah nilai terbaca.
            score = (valid_count, valid_count == len(TAHUN_LIST), priority)
            raw_values = {}
            for year in TAHUN_LIST:
                column_index = mapping.get(year)
                raw_values[str(year)] = (
                    cells[column_index].strip()
                    if column_index is not None and column_index < len(cells)
                    else None
                )

            candidate = {
                "nama": cells[name_index].strip() or code,
                "nilai": parsed,
                "_score": score,
                "_row_index": row_index,
                "_mapping": mapping_name,
                "_raw_cells": cells[:12],
                "_raw_values": raw_values,
            }
            if best is None or candidate["_score"] > best["_score"]:
                best = candidate

        if best is None or best["_score"][0] == 0:
            ignored_code_rows.append({"row_index": row_index, "code": code, "reason": "tidak ada nilai tahun numerik yang terbaca", "cells": cells[:12]})
            continue

        candidates_by_id.setdefault(code, []).append(best)

    rows_by_id = {}
    duplicate_conflicts = []
    for code, candidates in candidates_by_id.items():
        if len(candidates) > 1:
            duplicate_ids.append(code)

        # Pilih kandidat dengan nilai paling lengkap. Jika sama lengkap, pilih
        # kandidat yang memakai kolom relatif terhadap posisi kode.
        selected = max(candidates, key=lambda item: (item["_score"], -item["_row_index"]))
        comparable = [c["nilai"] for c in candidates if all(c["nilai"].get(y) is not None for y in TAHUN_LIST)]
        if len(comparable) > 1 and any(values != comparable[0] for values in comparable[1:]):
            duplicate_conflicts.append({"id_data": code, "nilai_kandidat": comparable})

        rows_by_id[code] = {
            "nama": selected["nama"],
            "nilai": selected["nilai"],
            "_debug": {
                "row_index": selected["_row_index"],
                "mapping": selected["_mapping"],
                "raw_cells": selected["_raw_cells"],
                "raw_values": selected["_raw_values"],
                "jumlah_kandidat": len(candidates),
            },
        }

    parser_info = {
        "jumlah_baris_html": len(parser.rows),
        "jumlah_kode_terbaca": len(rows_by_id),
        "kolom_tahun_header": {str(k): v for k, v in year_columns.items()},
        "header_tahun_terdeteksi": header_detected,
        "indeks_baris_header": header_row_index,
        "kode_duplikat": sorted(set(duplicate_ids)),
        "duplikat_dengan_nilai_berbeda": duplicate_conflicts[:20],
        "baris_kode_diabaikan": ignored_code_rows[:20],
        "contoh_baris_terpilih": {
            code: rows_by_id[code].get("_debug")
            for code in ["9.24.0002", "9.24.0002.001", "9.24.0002.001.01"]
            if code in rows_by_id
        },
    }
    return rows_by_id, parser_info


def expected_ids():
    expected = {"9.24.0002"}
    for month_number in range(1, 13):
        month_code = f"9.24.0002.{month_number:03d}"
        expected.add(month_code)
        expected.update(f"{month_code}.{mag_number:02d}" for mag_number in range(1, 6))
    return expected


def buat_data_bulanan(rows_by_id):
    bulan_data = []
    for month_number in range(1, 13):
        month_code = f"9.24.0002.{month_number:03d}"
        month_item = rows_by_id.get(month_code)
        if not month_item:
            continue

        row = {"bulan": month_item["nama"] or BULAN_INDONESIA[month_number - 1]}
        row["_kode_bulan"] = month_code
        row["_raw_magnitudes"] = {str(year): {} for year in TAHUN_LIST}
        row["_magnitude_codes_present"] = set()

        for year in TAHUN_LIST:
            row[f"total_{year}"] = month_item["nilai"].get(year)

        for mag_number, field in enumerate(FIELD_MAGNITUDO, start=1):
            mag_code = f"{month_code}.{mag_number:02d}"
            mag_item = rows_by_id.get(mag_code)
            if mag_item is not None:
                row["_magnitude_codes_present"].add(mag_code)
            for year in TAHUN_LIST:
                row[f"{field}_{year}"] = (
                    mag_item["nilai"].get(year) if mag_item else None
                )
                row["_raw_magnitudes"][str(year)][field] = (
                    mag_item.get("_debug", {}).get("raw_values", {}).get(str(year))
                    if mag_item else None
                )

        # Field lama dipertahankan untuk kompatibilitas UI; merepresentasikan 2024.
        for field in FIELD_MAGNITUDO:
            row[field] = row[f"{field}_2024"]

        bulan_data.append(row)

    return bulan_data


def lengkapi_nol_yang_dapat_dibuktikan(live_extracted):
    """Isi nilai subkategori kosong dengan 0 hanya jika total kategori yang terbaca
    sudah persis sama dengan total bulanan sumber dan kode subkategori tersedia.
    Ini adalah deduksi aritmetis transparan, bukan angka perkiraan.
    """
    inferred = []
    unresolved = []
    gaps = []
    empty_markers = {"", "-", "—", "–", "n/a", "na", "null"}

    for row in live_extracted:
        month_code = row.get("_kode_bulan")
        for year in TAHUN_LIST:
            year_key = str(year)
            total_bulan = row.get(f"total_{year}")
            missing_fields = [
                field for field in FIELD_MAGNITUDO
                if row.get(f"{field}_{year}") is None
            ]
            if not missing_fields:
                continue

            known_sum = sum(
                int(row[f"{field}_{year}"])
                for field in FIELD_MAGNITUDO
                if row.get(f"{field}_{year}") is not None
            )
            raw_missing = {
                field: row.get("_raw_magnitudes", {}).get(year_key, {}).get(field)
                for field in missing_fields
            }
            # Hanya sel yang benar-benar kosong/placeholder yang boleh dideduksi.
            all_are_blank = all(
                value is None or str(value).strip().lower() in empty_markers
                for value in raw_missing.values()
            )
            all_source_codes_exist = all(
                f"{month_code}.{FIELD_MAGNITUDO.index(field) + 1:02d}"
                in row.get("_magnitude_codes_present", set())
                for field in missing_fields
            )

            if (
                total_bulan is not None
                and all_are_blank
                and all_source_codes_exist
                and known_sum == int(total_bulan)
            ):
                for field in missing_fields:
                    row[f"{field}_{year}"] = 0
                    if year == 2024:
                        row[field] = 0
                    inferred.append({
                        "bulan": row["bulan"],
                        "kode_bulan": month_code,
                        "tahun": year,
                        "kategori": field,
                        "nilai": 0,
                        "dasar": (
                            f"Sel kosong pada sumber; jumlah kategori lain ({known_sum}) "
                            f"sudah sama dengan total bulanan ({total_bulan})."
                        ),
                    })
            else:
                selisih = int(total_bulan) - known_sum if total_bulan is not None else None

                # Kasus khusus: total bulanan ada (>0) tetapi SELURUH rincian magnitudo kosong.
                # Ini bukan angka yang saling bertentangan, melainkan rincian yang tidak
                # dipublikasikan sumber. Kosong sebagian dengan selisih tetap "belum terbukti".
                if (
                    IZINKAN_RINCIAN_KOSONG
                    and total_bulan is not None
                    and int(total_bulan) > 0
                    and len(missing_fields) == len(FIELD_MAGNITUDO)
                    and all_are_blank
                    and all_source_codes_exist
                ):
                    gaps.append({
                        "bulan": row["bulan"],
                        "kode_bulan": month_code,
                        "tahun": year,
                        "total_bulanan": int(total_bulan),
                        "kode_sel_kosong": [
                            f"{month_code}.{FIELD_MAGNITUDO.index(field) + 1:02d}"
                            for field in missing_fields
                        ],
                        "nilai_mentah_sel_kosong": raw_missing,
                        "catatan": (
                            "Sumber memuat total bulanan tetapi seluruh rincian magnitudo kosong. "
                            "Rincian bulan ini ditandai tidak tersedia (null); tidak diisi nol "
                            "maupun angka perkiraan."
                        ),
                    })
                    continue

                # Jelaskan secara eksplisit mengapa nol tidak dapat dibuktikan, supaya
                # bulan, kode baris, dan penyebabnya langsung terlihat di log dan banner.
                alasan = []
                if total_bulan is None:
                    alasan.append("total bulanan kosong/tidak terbaca di halaman sumber")
                if not all_source_codes_exist:
                    alasan.append("baris subkategori tidak ditemukan di halaman sumber")
                if not all_are_blank:
                    teks_non_angka = {
                        field: value for field, value in raw_missing.items()
                        if value is not None and str(value).strip().lower() not in empty_markers
                    }
                    alasan.append(f"sel berisi teks yang bukan angka: {teks_non_angka}")
                if selisih is not None and selisih > 0:
                    alasan.append(
                        f"jumlah kategori terbaca ({known_sum}) lebih kecil dari total bulanan "
                        f"({total_bulan}); selisih {selisih} tidak dapat dipastikan milik kategori yang kosong"
                    )
                elif selisih is not None and selisih < 0:
                    alasan.append(
                        f"jumlah kategori terbaca ({known_sum}) melebihi total bulanan ({total_bulan})"
                    )
                if not alasan:
                    alasan.append("penyebab tidak teridentifikasi; periksa nilai mentah sel")

                unresolved.append({
                    "bulan": row["bulan"],
                    "kode_bulan": month_code,
                    "tahun": year,
                    "total_bulanan": total_bulan,
                    "jumlah_kategori_yang_terbaca": known_sum,
                    "selisih_yang_belum_dijelaskan": selisih,
                    "kategori_kosong": missing_fields,
                    "kode_sel_kosong": [
                        f"{month_code}.{FIELD_MAGNITUDO.index(field) + 1:02d}"
                        for field in missing_fields
                    ],
                    "nilai_mentah_sel_kosong": raw_missing,
                    "semua_kode_subkategori_tersedia": all_source_codes_exist,
                    "alasan": alasan,
                    "dapat_dibuktikan_nol": False,
                })

    # Perbarui alias tanpa tahun setelah deduksi 2024.
    for row in live_extracted:
        for field in FIELD_MAGNITUDO:
            row[field] = row.get(f"{field}_2024")

    return inferred, unresolved, gaps


def buat_diagnostik(rows_by_id, live_extracted, parser_info, inferred_zero=None, unresolved_zero=None, source_gaps=None):
    expected = expected_ids()
    missing_ids = sorted(expected - set(rows_by_id.keys()))
    source_total_row = rows_by_id.get("9.24.0002")
    month_count = len(live_extracted)

    year_diagnostics = {}
    monthly_totals_match = {}
    magnitude_totals_match = {}
    monthly_magnitudes_match = {}
    inferred_zero = inferred_zero or []
    unresolved_zero = unresolved_zero or []
    source_gaps = source_gaps or []
    gap_keys = {(item["kode_bulan"], item["tahun"]) for item in source_gaps}
    warnings = []
    info_warnings = []
    blocking_warnings = []

    def tambah_peringatan(pesan, menghalangi=True):
        """`warnings` tetap memuat semuanya (kompatibel dengan UI); dua daftar lain memisahkan
        catatan informasi dari penyebab yang benar-benar membuat validasi gagal."""
        warnings.extend([pesan])
        (blocking_warnings if menghalangi else info_warnings).append(pesan)

    if inferred_zero:
        tambah_peringatan(
            f"{len(inferred_zero)} nilai kategori kosong disimpulkan 0 secara aritmetis "
            "karena jumlah kategori lain sudah sama dengan total bulanan. Rincian tersedia pada inferred_zero_from_reconciliation.",
            menghalangi=False,
        )
    for item in unresolved_zero[:5]:
        tambah_peringatan(
            f"Tahun {item['tahun']}, {item['bulan']} (kode {item['kode_bulan']}): kategori kosong "
            f"{', '.join(item['kode_sel_kosong'])} tidak dapat dibuktikan nol karena "
            f"{'; '.join(item['alasan'])}."
        )
    if len(unresolved_zero) > 5:
        tambah_peringatan(
            f"Masih ada {len(unresolved_zero) - 5} kombinasi bulan-tahun lain yang tidak dapat dibuktikan nol; "
            "lihat unresolved_missing_magnitudes pada /api/debug-validation."
        )

    for item in source_gaps:
        tambah_peringatan(
            f"Tahun {item['tahun']}, {item['bulan']}: sumber memuat total bulanan ({item['total_bulanan']}) "
            "tetapi seluruh rincian magnitudo kosong; rincian bulan ini ditandai tidak tersedia (null) "
            "dan tidak diisi angka perkiraan.",
            menghalangi=False,
        )

    if source_total_row is None:
        tambah_peringatan("Baris total indikator utama (9.24.0002) tidak ditemukan.")

    if month_count != 12:
        tambah_peringatan(f"Ditemukan {month_count} dari 12 baris bulan.")

    if missing_ids:
        tambah_peringatan(
            f"Ada {len(missing_ids)} kode indikator yang tidak ditemukan; "
            f"contoh: {', '.join(missing_ids[:8])}."
        )
    if not parser_info.get("header_tahun_terdeteksi", False):
        tambah_peringatan("Header kolom tahun 2024-2026 tidak berhasil dideteksi secara eksplisit.")
    if parser_info.get("duplikat_dengan_nilai_berbeda"):
        tambah_peringatan("Ada baris indikator duplikat dengan nilai berbeda; periksa contoh kandidat pada diagnostik parser.")

    for year in TAHUN_LIST:
        source_total = (
            source_total_row["nilai"].get(year)
            if source_total_row is not None else None
        )

        month_values = [row.get(f"total_{year}") for row in live_extracted]
        months_complete = len(month_values) == 12 and all(v is not None for v in month_values)
        month_total = sum(int(v) for v in month_values if v is not None)

        magnitude_values = []
        magnitude_values_complete = True
        month_mismatches = []
        gap_months = []
        gap_total = 0

        for row in live_extracted:
            if (row.get("_kode_bulan"), year) in gap_keys:
                # Rincian tidak dipublikasikan sumber: dikeluarkan dari pemeriksaan kategori,
                # tetapi total bulanannya tetap ikut dicocokkan dengan total tahunan.
                gap_months.append(row["bulan"])
                gap_total += int(row.get(f"total_{year}") or 0)
                continue
            values = [row.get(f"{field}_{year}") for field in FIELD_MAGNITUDO]
            if any(value is None for value in values):
                magnitude_values_complete = False
                magnitude_values.extend(value for value in values if value is not None)
                continue

            month_magnitude_total = sum(int(value) for value in values)
            magnitude_values.extend(values)
            month_total_value = row.get(f"total_{year}")
            if month_total_value is not None and month_magnitude_total != int(month_total_value):
                month_mismatches.append({
                    "bulan": row["bulan"],
                    "total_indikator_bulan": int(month_total_value),
                    "total_kategori_magnitudo": month_magnitude_total,
                    "selisih": month_magnitude_total - int(month_total_value),
                })

        magnitude_total = sum(int(v) for v in magnitude_values)
        monthly_match = (
            source_total is not None and months_complete and month_total == int(source_total)
        )
        magnitude_match = (
            source_total is not None
            and magnitude_values_complete
            and len(live_extracted) == 12
            and magnitude_total + gap_total == int(source_total)
        )
        month_magnitude_match = (
            magnitude_values_complete
            and len(live_extracted) == 12
            and not month_mismatches
        )

        monthly_totals_match[str(year)] = monthly_match
        magnitude_totals_match[str(year)] = magnitude_match
        monthly_magnitudes_match[str(year)] = month_magnitude_match

        year_diagnostics[str(year)] = {
            "total_indikator_utama": source_total,
            "total_12_bulan": month_total if months_complete else None,
            "total_5_kategori_magnitudo": magnitude_total if magnitude_values_complete else None,
            "jumlah_bulan_terbaca": len(live_extracted),
            "nilai_total_bulanan_lengkap": months_complete,
            "nilai_magnitudo_lengkap": magnitude_values_complete,
            "total_bulanan_cocok": monthly_match,
            "total_magnitudo_cocok": magnitude_match,
            "kategori_per_bulan_cocok": month_magnitude_match,
            "bulan_selisih_magnitudo": month_mismatches,
            "bulan_tanpa_rincian_magnitudo": gap_months,
            "total_bulan_tanpa_rincian": gap_total,
        }

        if not monthly_match:
            tambah_peringatan(
                f"Tahun {year}: total 12 bulan ({month_total if months_complete else 'tidak lengkap'}) "
                f"tidak cocok dengan indikator utama ({source_total})."
            )
        if not magnitude_values_complete:
            tambah_peringatan(
                f"Tahun {year}: ada nilai kategori magnitudo kosong/tidak terbaca."
            )
        if month_mismatches:
            examples = "; ".join(
                f"{m['bulan']} (indikator {m['total_indikator_bulan']}, magnitudo {m['total_kategori_magnitudo']})"
                for m in month_mismatches[:5]
            )
            tambah_peringatan(f"Tahun {year}: jumlah magnitudo per bulan tidak cocok: {examples}.")
        if magnitude_values_complete and not magnitude_match:
            tambah_peringatan(
                f"Tahun {year}: total kategori magnitudo ({magnitude_total})"
                + (f" ditambah total bulan tanpa rincian ({gap_total})" if gap_total else "")
                + f" tidak sama dengan indikator utama ({source_total})."
            )

    complete = (
        month_count == 12
        and not missing_ids
        and parser_info.get("header_tahun_terdeteksi", False)
        and not parser_info.get("duplikat_dengan_nilai_berbeda")
        and all(year_diagnostics[str(year)]["nilai_total_bulanan_lengkap"] for year in TAHUN_LIST)
        and all(year_diagnostics[str(year)]["nilai_magnitudo_lengkap"] for year in TAHUN_LIST)
    )
    passed = (
        complete
        and source_total_row is not None
        and all(monthly_totals_match.values())
        and all(magnitude_totals_match.values())
        and all(monthly_magnitudes_match.values())
        and not parser_info.get("duplikat_dengan_nilai_berbeda")
    )

    return {
        "complete": complete,
        "passed": passed,
        "missing_ids": missing_ids,
        "parser": parser_info,
        "per_tahun": year_diagnostics,
        "monthly_totals_match_indicator": monthly_totals_match,
        "magnitude_totals_match_indicator": magnitude_totals_match,
        "monthly_magnitudes_match": monthly_magnitudes_match,
        "inferred_zero_from_reconciliation": inferred_zero,
        "unresolved_missing_magnitudes": unresolved_zero,
        "warnings": warnings,
        "blocking_warnings": blocking_warnings,
        "info_warnings": info_warnings,
        "source_gaps": source_gaps,
        "rincian_magnitudo_lengkap": not source_gaps,
    }


async def ambil_sumber_dan_parse():
    request_params = {"data_id": "9.24.0002", "ryear": "2024 - 2026"}
    request_headers = {
        "User-Agent": "Mozilla/5.0",
        "Accept": "text/html,application/xhtml+xml",
        "X-instansi-Code": DEFAULT_INSTANSI_CD,
    }

    try:
        async with httpx.AsyncClient(timeout=25.0, follow_redirects=True) as client:
            response = await client.get(
                DETAIL_PAGE_URL,
                params=request_params,
                headers=request_headers,
            )
            response.raise_for_status()
            source_html = response.text
    except httpx.HTTPError as error:
        print(f"GAGAL MENGAMBIL DATA SEDATA SEBANTUL: {error}")
        raise HTTPException(
            status_code=503,
            detail="Tidak dapat mengambil data dari Sedata Sebantul. Periksa koneksi lalu coba lagi. Tidak ada data demo yang digunakan.",
        ) from error

    if "9.24.0002" not in source_html:
        raise HTTPException(
            status_code=503,
            detail="Halaman sumber berhasil diakses, tetapi kode indikator 9.24.0002 tidak ditemukan pada HTML.",
        )

    rows_by_id, parser_info = ambil_data_dari_halaman(source_html)
    live_extracted = buat_data_bulanan(rows_by_id)
    inferred_zero, unresolved_zero, source_gaps = lengkapi_nol_yang_dapat_dibuktikan(live_extracted)
    diagnostic = buat_diagnostik(
        rows_by_id,
        live_extracted,
        parser_info,
        inferred_zero=inferred_zero,
        unresolved_zero=unresolved_zero,
        source_gaps=source_gaps,
    )

    return response, source_html, rows_by_id, live_extracted, diagnostic


@app.get("/api/debug-validation")
async def debug_validation():
    """Endpoint diagnosis. Menampilkan hasil pembacaan dan selisih tanpa mengirim data demo."""
    response, source_html, rows_by_id, live_extracted, diagnostic = await ambil_sumber_dan_parse()
    return {
        "sumber_url": str(response.url),
        "panjang_html": len(source_html),
        "jumlah_indikator_terbaca": len(rows_by_id),
        "jumlah_bulan_terbaca": len(live_extracted),
        "lolos_validasi": diagnostic["passed"],
        "masalah_penghalang": diagnostic["blocking_warnings"],
        "diagnostik": diagnostic,
    }


@app.get("/api/dashboard-data")
async def get_dashboard_data():
    """Hanya mengirim data resmi yang lolos validasi; tidak menggunakan fallback."""
    response, source_html, rows_by_id, live_extracted, validation = await ambil_sumber_dan_parse()

    if not validation["passed"]:
        print("GAGAL VALIDASI SEDATA SEBANTUL - penyebab yang menghalangi:")
        for warning in validation["blocking_warnings"]:
            print(" -", warning)
        for note in validation["info_warnings"]:
            print(" (info, tidak menghalangi) -", note)
        raise HTTPException(
            status_code=503,
            detail=(
                "Data Sedata Sebantul belum lolos validasi. Buka "
                "/api/debug-validation untuk melihat total indikator, total kategori, "
                "kode yang tidak terbaca, dan bulan yang memiliki selisih. "
                + " ".join(validation["blocking_warnings"][:4])
            ),
        )

    # Hapus metadata parser internal; hanya kirim data tabel yang diperlukan frontend.
    public_rows = [
        {key: value for key, value in row.items() if not key.startswith("_")}
        for row in live_extracted
    ]
    df = pd.DataFrame(public_rows)
    analytics = {"kategori": df["bulan"].tolist()}

    for year in TAHUN_LIST:
        analytics[f"nilai_{year}"] = [int(v) for v in df[f"total_{year}"].tolist()]

    # Rincian yang tidak dipublikasikan sumber tetap None (null), bukan 0.
    for number, field in enumerate(FIELD_MAGNITUDO, start=1):
        analytics[f"mag_{number}"] = [int_atau_none(row.get(field)) for row in public_rows]
        for year in TAHUN_LIST:
            analytics[f"mag_{number}_{year}"] = [
                int_atau_none(row.get(f"{field}_{year}")) for row in public_rows
            ]

    rincian_tidak_tersedia = [
        {
            "tahun": item["tahun"],
            "bulan": item["bulan"],
            "indeks_bulan": int(item["kode_bulan"].rsplit(".", 1)[-1]) - 1,
            "total_bulanan": item["total_bulanan"],
        }
        for item in validation.get("source_gaps", [])
    ]
    catatan_sumber = [
        f"Rincian magnitudo {item['bulan']} {item['tahun']} tidak tersedia di Sedata Sebantul "
        f"(total bulanan {item['total_bulanan']} kejadian). Ditampilkan sebagai tidak tersedia, bukan nol."
        for item in rincian_tidak_tersedia
    ]
    if catatan_sumber:
        print("INFO: " + " ".join(catatan_sumber))

    fetched_at = datetime.now(timezone.utc).astimezone(
        ZoneInfo("Asia/Jakarta")
    ).isoformat(timespec="seconds")

    source_total_row = rows_by_id["9.24.0002"]
    summary = {
        f"total_{year}": int(df[f"total_{year}"].sum())
        for year in TAHUN_LIST
    }

    return {
        "judul_data": source_total_row["nama"] or "Jumlah Kejadian Gempa menurut Bulan dan Magnitudo",
        "pemutakhiran": ambil_label_pemutakhiran(source_html),
        "diambil_pada": fetched_at,
        "mode_active": "live",
        "is_live": True,
        "sumber": {"nama": NAMA_SUMBER, "url": str(response.url)},
        "validasi_data": validation,
        "rincian_magnitudo_lengkap": not rincian_tidak_tersedia,
        "rincian_tidak_tersedia": rincian_tidak_tersedia,
        "catatan_sumber": catatan_sumber,
        "data_tabel": public_rows,
        "analitik": analytics,
        "summary": summary,
    }
