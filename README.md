# MachSense AI — Klasifikasi Kegagalan Mesin dengan XGBoost, TabNet, dan FT-Transformer

**MachSense AI** adalah aplikasi web untuk memperkirakan apakah kondisi mesin tergolong **Normal** atau **Gagal**. Masukkan kualitas produk, dua suhu, putaran, torsi, dan lama pemakaian alat. Aplikasi membandingkan keputusan tiga model dan menunjukkan parameter mana yang paling memengaruhi skor.

**Demo langsung** · [![Live Demo](https://img.shields.io/badge/Live_Demo-MachSense_AI-009688?style=for-the-badge&logo=github)](https://aryagusti1141-commits.github.io/MachSense-AI-UAP/).

![Dari 39 kegagalan pada data uji, FT-Transformer mendeteksi 28 dan melewatkan 11. Enam dari 34 alarm merupakan alarm palsu.](reports/readme/deteksi.png)

[Coba prediksi](#mulai-mencoba) · [Data asli](#sumber-data) · [Grafik data latih](#grafik-data-latih) · [Eksperimen model](#model-yang-dibandingkan) · [Hasil uji](#hasil-pengujian) · [Instalasi](#instalasi-lokal)

## Tujuan proyek

**Ujian Akhir Praktikum Pembelajaran Mesin** · Arya Gusti Pramuditya · Informatika, Universitas Muhammadiyah Malang

Kegagalan mesin bisa menghentikan proses produksi. Di sisi lain, terlalu banyak alarm palsu membuat pemeriksaan menjadi kurang efisien. Proyek ini membandingkan tiga model untuk melihat seberapa sering masing-masing mampu mendeteksi kegagalan dan seberapa sering alarmnya keliru.

Data yang digunakan bersifat sintetis. Aplikasi mengklasifikasikan satu kondisi sebagai **Normal** atau **Gagal**. Hasilnya tidak menentukan kapan mesin akan rusak atau memastikan penyebab kerusakan fisik.

## Mulai mencoba

1. Buka dashboard lalu pilih **Prediksi**. Apabila demo belum aktif, ikuti [instalasi lokal](#instalasi-lokal).
2. Pilih **Normal · 8001** dan tekan **Jalankan prediksi**. Ulangi dengan **Gagal · 8027**. Angka 8001 dan 8027 adalah nomor baris data.
3. Pilih **Lihat pengaruh & simulasi**. Pada contoh 8027, pilih **Keausan**, masukkan `115`, lalu tekan **Coba simulasi**. Lima input lainnya tetap.
4. Buka **Evaluasi**. Pilih satu model pada bagian **Matriks konfusi** untuk membandingkan berapa banyak kasus yang dikenali atau terlewat.

| Masukan                | Maknanya                               | Contoh 8001 | Contoh 8027 |
| ---------------------- | -------------------------------------- | ----------: | ----------: |
| Kualitas produk        | L rendah, M sedang, H tinggi           |           M |           L |
| Suhu udara             | Suhu lingkungan dalam Kelvin           |       300,8 |       300,7 |
| Suhu proses            | Suhu ketika mesin bekerja dalam Kelvin |         312 |       311,9 |
| Putaran                | Jumlah putaran per menit (rpm)         |        1443 |        1399 |
| Torsi                  | Besarnya gaya putar dalam N·m          |        53,3 |        50,2 |
| Keausan                | Lama pemakaian alat dalam menit        |         151 |         222 |
| **Hasil ketiga model** |                                        |  **Normal** |   **Gagal** |

Untuk angka desimal, gunakan koma atau titik. Ketik `1400` untuk seribu empat ratus putaran. Jika aplikasi memperingatkan bahwa nilai berada di luar rentang data latih, periksa angka dan satuannya.

### Membaca hasil prediksi

Setiap model memiliki **ambang** sendiri. Skor yang mencapai atau melebihi ambang menghasilkan kelas Gagal. Contohnya, pada data 8027 skor FT-Transformer sekitar **0,475915**, lebih tinggi dari ambang **0,407228**. Saat waktu pemakaian diubah dari 222 menjadi 115 menit, skor simulasi turun menjadi sekitar **0,001759** dan kelas berubah menjadi Normal. Simulasi tidak menambah riwayat.

Skor 0,475915 tidak otomatis berarti peluang kerusakan sebesar 47,59%. Skor ini dipakai untuk membandingkan masukan dengan ambang model. Untuk masukan manual, kondisi sebenarnya belum diketahui.

**Mengapa hasilnya berubah?** Pada contoh 8027, keausan memberikan kontribusi terbesar terhadap kenaikan skor FT-Transformer jika dibandingkan dengan contoh acuan. Ketika kamu mengubah keausan, aplikasi juga menghitung ulang dua nilai yang bergantung padanya, yaitu beban keausan dan interaksi putaran. Simulasi ini menunjukkan respons model. Pengaruh fisik penggantian alat perlu diuji tersendiri.

<details>
<summary>Bagaimana aplikasi menjelaskan pengaruh tiap masukan?</summary>

Grafik pengaruh memakai **metode Shapley dengan satu acuan**. Aplikasi membandingkan masukan dengan satu contoh normal asli dari data latih, yaitu UDI 2634. Keenam parameter menghasilkan 64 kombinasi nilai masukan dan acuan. Aplikasi menghitung ulang fitur turunannya untuk setiap kombinasi. Batang merah menunjukkan kenaikan skor gagal dan batang hijau menunjukkan penurunan. Jika nilai acuan berubah, kontribusi juga dapat berubah.

</details>

## Isi dashboard

| Menu      | Kegunaan                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------- |
| Ringkasan | Melihat model utama, perbandingan performa, jumlah deteksi, dan visualisasi motor.             |
| Prediksi  | Menguji contoh atau angka sendiri, membaca pengaruh parameter, dan mencoba simulasi.           |
| Evaluasi  | Membandingkan metrik, mengganti model di matriks konfusi, serta mengunduh hasil dalam CSV.     |
| Dataset   | Melihat sumber data, pembagian data, dan rentang fitur.                                        |
| Riwayat   | Membuka kembali, mengunduh, atau menghapus hingga 50 prediksi terakhir pada browser yang sama. |

## Sumber data

S. Matzka (2020), [AI4I 2020 Predictive Maintenance Dataset](https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset), UCI Machine Learning Repository. [DOI 10.24432/C5HS5C](https://doi.org/10.24432/C5HS5C) · [Lisensi data CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Berkas [ai4i2020.csv](data/ai4i2020.csv) berisi 10.000 pengamatan sintetis dengan 14 kolom. Kolom `Machine failure` merupakan jawaban yang dipelajari model. Nilai 0 menandai Normal dan 1 menandai Gagal. Identitas produk, nomor baris, dan label jenis kegagalan tidak menjadi masukan model.

![Komposisi 10.000 baris AI4I menurut kualitas produk. Data berisi 9.661 kondisi normal dan 339 kondisi gagal.](reports/readme/data-asli.png)

**Cara membaca gambar** — Dari 6.000 produk tipe L, ada 235 kasus gagal. Jadi angka 3,92% memakai seluruh produk tipe L sebagai pembagi. Proporsi gagal untuk semua tipe adalah 339 dari 10.000, atau **3,39%**. Perbedaan antarjenis produk ini belum membuktikan penyebab kegagalan.

### Pembagian data

UDI adalah nomor pengamatan. Proyek membagi data menurut urutan UDI. Setiap pengamatan beserta variasinya hanya masuk ke satu bagian. Kolom Normal dan Gagal sudah mencakup data tambahan.

| Bagian    | UDI sumber   |       Asli |   Tambahan |     Normal |   Gagal |      Total |
| --------- | ------------ | ---------: | ---------: | ---------: | ------: | ---------: |
| Latih     | 1–6.000      |      6.000 |     10.000 |     15.315 |     685 |     16.000 |
| Validasi  | 6.001–8.000  |      2.000 |          0 |      1.955 |      45 |      2.000 |
| Uji       | 8.001–10.000 |      2.000 |          0 |      1.961 |      39 |      2.000 |
| **Total** |              | **10.000** | **10.000** | **19.231** | **769** | **20.000** |

Data **latih** membantu model mengenali pola. Data **validasi** dipakai untuk memilih konfigurasi, ambang dan model utama. Data **uji** dipakai setelah pilihan tersebut ditetapkan.

**Augmentasi** berarti membuat variasi data latih. Proyek menggeser suhu udara dan suhu proses bersama sebesar +0,1 K atau −0,1 K. Kandidat yang keluar dari rentang suhu latih disaring dan duplikasi fitur di antara kandidat dihapus. Sebanyak 10.000 variasi dipilih. Hasil pengolahan tersimpan di [dataset_uap.csv](data/dataset_uap.csv). Variasi tersebut berasal dari pengamatan yang sudah ada.

Model menerima **12 fitur**. Lima angka pengukuran dilengkapi empat nilai turunan berupa selisih suhu, daya, torsi × lama pemakaian, dan putaran × lama pemakaian. Kualitas produk diubah menjadi tiga kolom indikator L, M, dan H.

<details>
<summary>Lihat cara menghitung 12 fitur dari enam masukan</summary>

| Kelompok            | Jumlah | Isi atau perhitungan                                      |
| ------------------- | -----: | --------------------------------------------------------- |
| Pengukuran langsung |      5 | Suhu udara, suhu proses, putaran, torsi, keausan          |
| Selisih suhu        |      1 | Suhu proses − suhu udara                                  |
| Daya mekanis (watt) |      1 | Torsi × putaran × 2π / 60                                 |
| Beban keausan       |      1 | Torsi × keausan                                           |
| Interaksi putaran   |      1 | Putaran × keausan                                         |
| Kualitas            |      3 | Satu kolom per tipe. Produk M menjadi L = 0, M = 1, H = 0 |

Ketiga model memakai urutan fitur yang sama. TabNet dan FT-Transformer menggunakan transformasi yang tersimpan di `models/preproses_nn.joblib`. XGBoost memakai fitur tanpa standardisasi.

</details>

## Grafik data latih

Ketiga gambar di bagian ini memakai **6.000 baris latih asli**. Angkanya berbeda dari keseluruhan dataset dan dari 2.000 baris uji.

### Seberapa sering mesin gagal?

![Distribusi kelas pada 6.000 data latih asli. Sebanyak 5.745 normal dan 255 gagal.](reports/01_kondisi.png)

Sebelum augmentasi, 255 dari 6.000 pengamatan latih berlabel Gagal (4,25%). Kelas ini jarang muncul. Itu sebabnya hasil deteksi kegagalan perlu diperiksa tersendiri.

### Apa perbedaan pengukurannya?

![Sebaran putaran, torsi, keausan dan selisih suhu pada kondisi normal dan gagal.](reports/02_parameter.png)

Garis di tengah kotak menunjukkan median, yaitu nilai tengah setelah data diurutkan. Kotak berisi separuh data di bagian tengah.

| Median           | Normal | Gagal |
| ---------------- | -----: | ----: |
| Putaran (rpm)    |  1.509 | 1.362 |
| Torsi (N·m)      |   39,7 |  53,0 |
| Keausan (menit)  |    108 |   147 |
| Selisih suhu (K) |    9,5 |   8,6 |

Torsi dan keausan cenderung lebih tinggi pada kelompok Gagal. Kedua kelompok masih memiliki rentang yang tumpang tindih. Karena itu, angka seperti 147 menit tidak bisa dijadikan batas kerusakan untuk semua mesin.

<details>
<summary>Bagaimana hubungan antarparameter? Buka peta korelasi</summary>

![Korelasi Pearson sembilan fitur numerik pada data latih asli. Hubungan putaran dan torsi sekitar negatif 0,87.](reports/03_korelasi.png)

Nilai mendekati +1 menunjukkan dua pengukuran cenderung naik bersama. Nilai mendekati −1 menunjukkan arah yang berlawanan. Contohnya, putaran dan torsi memiliki korelasi sekitar −0,87. Korelasi ini menggambarkan pola dalam data, tanpa menetapkan sebab dan akibat.

[Unduh statistik deskriptif sembilan fitur](reports/statistik_deskriptif.csv)

</details>

## Model yang dibandingkan

- **XGBoost** menggabungkan banyak pohon keputusan. Pohon berikutnya membantu memperbaiki kesalahan sebelumnya. Model ini menjadi pembanding untuk dua jaringan saraf.
- **TabNet** menggunakan jaringan saraf yang memilih informasi penting secara bertahap saat membaca satu baris data.
- **FT-Transformer** menggunakan jaringan saraf yang mempelajari hubungan antarfitur, misalnya antara torsi dan lama pemakaian alat.

Keputusan utama mengikuti model dengan **Average Precision (AP) validasi** tertinggi. AP merangkum kemampuan model mengurutkan kasus gagal di berbagai ambang. Data uji disimpan untuk pemeriksaan akhir.

### Apa yang terjadi selama pelatihan?

Pada data validasi, proyek membandingkan beberapa konfigurasi dan bobot kelas. Bobot yang lebih besar memberi penalti lebih tinggi saat model melewatkan kegagalan dalam pelatihan. Ambang keputusan kemudian dipilih berdasarkan F1 validasi. Buka setiap bagian untuk melihat grafik eksperimennya.

<details>
<summary>XGBoost · Perbandingan 8 dan 12 fitur, augmentasi dan ambang</summary>

![Eksperimen empat kombinasi jumlah fitur dan augmentasi pada XGBoost.](reports/04_eksperimen_xgboost.png)

Dengan 12 fitur, AP validasi naik dari 79,44% menjadi 80,84% setelah augmentasi. Dengan 8 fitur, AP justru turun dari 69,91% menjadi 69,21%. Sesudah pencarian parameter, konfigurasi dengan kedalaman pohon maksimum 3 dan bobot kelas 1 mencapai AP 81,27%.

![Matriks validasi XGBoost. Dari 45 kasus gagal, 33 terdeteksi dan 12 terlewat, dengan 7 alarm palsu.](reports/05_confusion_matrix_xgboost.png)

Menurunkan ambang dari 0,5 menjadi sekitar 0,149 menambah jumlah kasus validasi yang terdeteksi dari 27 menjadi 33. Pada saat yang sama, alarm palsu bertambah dari 2 menjadi 7. F1 naik dari 72,97% menjadi 77,65%.

[Percobaan fitur](reports/eksperimen_xgboost.csv) · [Pencarian parameter](reports/xgb_validasi.csv) · [Perubahan ambang](reports/threshold_xgboost.csv)

</details>

<details>
<summary>TabNet · Perkembangan pelatihan dan matriks validasi</summary>

![Loss pelatihan dan AP validasi TabNet. AP terbaik tercatat pada putaran pelatihan ke-47.](reports/06_training_tabnet.png)

Satu _epoch_ berarti satu putaran belajar menggunakan data latih. Grafik kiri menunjukkan besar kesalahan selama proses belajar. Grafik kanan menunjukkan AP pada data validasi. TabNet mencapai AP terbaik 75,92% pada epoch ke-47 dengan bobot kelas gagal sekitar 4,73.

![Matriks validasi TabNet. Sebanyak 29 kegagalan terdeteksi, 16 terlewat dan 4 alarm palsu.](reports/07_confusion_matrix_tabnet.png)

TabNet menghasilkan 4 alarm palsu pada validasi, paling sedikit di antara ketiga model. Sebanyak 16 dari 45 kegagalan masih terlewat.

[Riwayat pelatihan](reports/riwayat_tabnet.csv) · [Percobaan bobot](reports/tabnet_validasi.csv)

</details>

<details>
<summary>FT-Transformer · Perkembangan pelatihan dan matriks validasi</summary>

![Loss pelatihan, AP validasi terbaik pada epoch ke-29 dan matriks validasi FT-Transformer.](reports/08_ft_transformer.png)

Pada epoch ke-29, FT-Transformer dengan bobot kelas 1 mencapai AP validasi **82,55%**. Pada ambang terpilih, model mengenali 31 dari 45 kegagalan dengan 4 alarm palsu. AP tertinggi ini menjadi dasar pemilihan model utama. XGBoost memiliki F1 validasi sedikit lebih tinggi pada ambang pilihannya.

[Riwayat pelatihan](reports/riwayat_ft.csv) · [Percobaan bobot](reports/ft_validasi.csv) · [Perbandingan validasi](reports/perbandingan_validasi.csv)

</details>

## Hasil pengujian

Dari 2.000 kasus uji, 1.961 berlabel Normal dan 39 berlabel Gagal. Model yang selalu menjawab Normal akan mencapai akurasi 98,05% sambil melewatkan seluruh kegagalan. Karena itu, jumlah kegagalan yang terdeteksi dan alarm palsu penting untuk dibaca bersama akurasi.

![Perbandingan akurasi, precision, recall, F1 dan AP pada 2.000 data uji. FT-Transformer unggul pada F1 dan AP.](reports/11_perbandingan_model.png)

| Model              | AP validasi |     AP uji | Akurasi uji |  Precision |     Recall |         F1 |
| ------------------ | ----------: | ---------: | ----------: | ---------: | ---------: | ---------: |
| **FT-Transformer** |  **82,55%** | **80,11%** |  **99,15%** | **82,35%** | **71,79%** | **76,71%** |
| XGBoost            |      81,27% |     78,58% |      98,70% |     65,12% |     71,79% |     68,29% |
| TabNet             |      75,92% |     71,33% |      98,95% |     82,14% |     58,97% |     68,66% |

**Precision** menjawab berapa banyak alarm yang benar. **Recall** menjawab berapa banyak kegagalan yang ditemukan. **F1** merangkum keseimbangan keduanya. Ketiga metrik tersebut memakai Gagal sebagai kelas positif.

### Membaca matriks konfusi

![Matriks konfusi data uji untuk XGBoost, TabNet dan FT-Transformer. Baris untuk kondisi aktual dan kolom untuk prediksi.](reports/09_confusion_matrix_uji.png)

Baca gambar dari **baris** untuk kondisi sebenarnya, lalu **kolom** untuk keputusan model. Kotak kiri bawah adalah kegagalan yang diprediksi Normal. Kotak kanan atas adalah kondisi normal yang memicu alarm.

| Model          |   Ambang | Normal benar | Alarm palsu | Gagal terlewat | Gagal terdeteksi |
| -------------- | -------: | -----------: | ----------: | -------------: | ---------------: |
| FT-Transformer | 0,407228 |        1.955 |           6 |             11 |               28 |
| XGBoost        | 0,148986 |        1.946 |          15 |             11 |               28 |
| TabNet         | 0,890990 |        1.956 |           5 |             16 |               23 |

**FT-Transformer** menemukan 28 dari 39 kegagalan, sama banyaknya dengan XGBoost, dengan sembilan alarm palsu lebih sedikit. TabNet menghasilkan satu alarm palsu lebih sedikit daripada FT-Transformer, tetapi melewatkan lima kegagalan lebih banyak. FT-Transformer dipilih berdasarkan AP validasi dan juga mencatat F1 uji tertinggi.

Ada 11 kegagalan yang masih terlewat oleh model utama. Jumlah kasus gagal dalam data uji hanya 39, sehingga satu kasus mengubah recall sekitar 2,56 poin persentase. Hasil ini berlaku untuk pembagian data tersebut.

### Contoh prediksi benar dan keliru

![Empat baris data uji dengan angka sensor dan skor FT-Transformer. UDI 8001 dan 8027 benar, UDI 8011 alarm palsu dan UDI 8112 gagal terlewat.](reports/readme/contoh-uji.png)

- **8001 dan 8027** menunjukkan contoh Normal dan Gagal yang dikenali dengan benar.
- **8011** memicu alarm palsu. Skor 0,451378 melampaui ambang 0,407228, padahal label aslinya Normal.
- **8112** adalah kegagalan yang terlewat. Skornya 0,031624, jauh di bawah ambang, walaupun labelnya Gagal.

[Lihat seluruh 2.000 hasil prediksi](reports/prediksi_uji.csv) · [Lihat enam perbandingan skor notebook dan API](reports/pengujian_api.csv)

<details>
<summary>Bagaimana perubahan ambang memengaruhi hasil? Buka kurva precision dan recall</summary>

![Kurva precision dan recall tiga model pada data uji dengan garis acuan 1,95 persen.](reports/10_pr_uji.png)

Sumbu horizontal menunjukkan bagian kegagalan yang ditemukan. Sumbu vertikal menunjukkan bagian alarm yang benar. Menurunkan ambang memungkinkan lebih banyak kegagalan terdeteksi, sekaligus dapat menambah alarm palsu. Garis putus-putus menunjukkan proporsi kasus gagal di data uji, yaitu 1,95%.

</details>

<details>
<summary>Apakah performa bertahan pada data uji? Buka grafik generalisasi</summary>

![AP validasi dan AP uji untuk ketiga model. Selisih terkecil terdapat pada FT-Transformer.](reports/12_generalisasi_model.png)

AP dari validasi ke pengujian turun sebesar 2,44 poin persentase untuk FT-Transformer, 2,69 untuk XGBoost, dan 4,58 untuk TabNet. Jumlah serta proporsi kasus gagal juga berbeda antarkelompok. Satu pembagian data belum dapat memastikan kinerja pada mesin atau lingkungan lain.

[Perbandingan AP validasi dan uji](reports/generalisasi_model.csv)

</details>

[Laporan pengujian CSV](reports/perbandingan_uji.csv) · [Metrik lengkap JSON](reports/evaluasi_final.json) · [Notebook eksperimen](MachSense_AI.ipynb)

## Instalasi lokal

Model sudah tersedia. Untuk mencoba dashboard tanpa melatih ulang, pilih salah satu cara berikut.

### Cara cepat dengan Python

Buka terminal di folder yang memuat `README.md`. Dengan Python terpasang, jalankan perintah ini.

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Buka [dashboard di browser](http://127.0.0.1:8000/). Versi ini memakai file yang sama dengan GitHub Pages. Tekan **Ctrl+C** untuk menghentikan server.

### Versi Flask dengan API

1. Pasang [Python 3.12](https://www.python.org/downloads/) dan [PDM](https://pdm-project.org/en/latest/#installation). Proyek mengunci versi Python ke 3.12.
2. Buka folder proyek di VS Code. Pilih **Terminal → New Terminal** dan pastikan `pyproject.toml` serta `backend.py` ada di folder itu.
3. Jalankan perintah berikut satu per satu. Instalasi awal membutuhkan koneksi internet.

```powershell
pdm use 3.12
pdm sync
pdm run python backend.py
```

4. Buka [dashboard Flask](http://127.0.0.1:5000/) dan periksa [status tiga model](http://127.0.0.1:5000/api/status). Hentikan dengan **Ctrl+C**.

Jika PDM di Windows dipasang pada Python 3.14, perintah `py -3.14 -m pdm` dapat menggantikan `pdm`. Interpreter untuk menjalankan proyek tetap Python 3.12.

### Membuka notebook

Untuk memeriksa eksperimen, buka [MachSense_AI.ipynb](MachSense_AI.ipynb) dengan ekstensi Jupyter di VS Code. Pilih kernel Python dari lingkungan PDM proyek. Hasil sebelumnya sudah tersimpan di dalam notebook. Jika ingin melatih ulang, gunakan salinan proyek karena sel pelatihan menulis ulang model dan laporan. Sebelum menjalankan sel pengujian API, jalankan ulang Flask agar memuat bobot terbaru.

## Publikasi dan kesesuaian dengan modul

Modul Ujian Akhir Pembelajaran Mesin versi 2.0, halaman 5 bagian 5, mencantumkan Flask pada pilihan a dan web kustom pada pilihan d. Halaman 6 meminta tautan repositori dan demo langsung. Modul memberi pilihan teknologi tanpa mewajibkan satu merek hosting.

Versi lokal menjalankan model di Flask. Untuk demo daring, proyek memakai pilihan web kustom dengan HTML, CSS, dan JavaScript. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) menyediakan berkas statis dari folder `docs/`. Browser memuat bobot model dan menghitung prediksi di perangkat pengunjung. Dengan cara ini, pengunjung bisa mencoba model tanpa menjalankan Python. API Flask hanya tersedia saat server Python berjalan.

Pastikan demo dapat dibuka dari jendela samaran sebelum tautannya dikumpulkan.

## Struktur proyek dan pengujian

| Lokasi                         | Isi                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `MachSense_AI.ipynb`           | Pengolahan data, pelatihan, perbandingan, dan uji integrasi.                  |
| `data/`, `models/`, `reports/` | Data, bobot model dan prapemrosesan, serta hasil evaluasi.                    |
| `backend.py`                   | Layanan Flask untuk status, evaluasi, prediksi dan perhitungan skor gabungan. |
| `static/`                      | Halaman, gaya, animasi, dan kode JavaScript yang digunakan Flask.             |
| `docs/`                        | Versi statis untuk GitHub Pages, termasuk bobot hasil ekspor.                 |
| `tools/`, `tests/`             | Pembuatan versi statis dan pengujian otomatis.                                |

<details>
<summary>API Flask dan contoh masukan</summary>

| Metode | Alamat            | Kegunaan                                                      |
| ------ | ----------------- | ------------------------------------------------------------- |
| GET    | `/api/status`     | Memeriksa kesiapan model                                      |
| GET    | `/api/evaluasi`   | Membaca hasil evaluasi                                        |
| POST   | `/api/prediksi`   | Mengirim satu objek seperti contoh di bawah                   |
| POST   | `/api/skor-batch` | Mengirim daftar berisi 1–64 objek untuk menghitung kontribusi |

```json
{
  "kualitas": "L",
  "suhu_udara": 300.7,
  "suhu_proses": 311.9,
  "putaran": 1399,
  "torsi": 50.2,
  "keausan": 222
}
```

</details>

<details>
<summary>Menguji dan memperbarui versi web</summary>

Gunakan lingkungan Flask di atas. Dua perintah terakhir juga memerlukan [Node.js](https://nodejs.org/).

```powershell
pdm run python tests/test_xai.py
pdm run python tests/verify.py docs/weights.json
node tests/xai.mjs docs/weights.json
```

Pengujian membandingkan klasifikasi ketiga model pada 2.000 data uji dengan notebook. Pengujian kontribusi memeriksa apakah skor acuan ditambah kontribusi enam parameter menghasilkan skor prediksi. Perbedaan pembulatan kecil dapat muncul di antara implementasi.

Untuk membuat ulang tiga gambar ringkasan dari CSV dan JSON, jalankan `pdm run python tools/readme_charts.py`. Dua belas grafik lainnya berasal dari notebook. Simpan folder `reports/` bersama README supaya gambarnya terlihat di GitHub.

Jika mengubah antarmuka, edit `static/` lalu jalankan `pdm run python tools/export_web.py docs`. Ulangi pengujian dan sertakan perubahan `docs/` saat melakukan commit. Jika arsitektur model berubah, sesuaikan juga `static/js/inference.mjs` sebelum mengekspor ulang.

</details>

## Privasi dan batas penggunaan

Riwayat prediksi disimpan pada browser yang digunakan. Hapus riwayat setelah menggunakan perangkat bersama. Versi web mengunduh bobot model ke browser sehingga bobot itu dapat disalin oleh pengunjung. Gunakan data contoh untuk demonstrasi. Muat model lokal hanya dari sumber tepercaya.

Dashboard memakai Three.js, ikon Lucide, dan font Manrope. Berkas lisensinya tersedia di [static/vendor](static/vendor/).
