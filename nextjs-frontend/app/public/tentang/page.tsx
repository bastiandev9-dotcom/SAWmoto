import Link from 'next/link';
import { BsFillJournalBookmarkFill } from "react-icons/bs";
import { RiFormula } from "react-icons/ri";
import { IoStatsChart } from "react-icons/io5";
import { CiCalculator2 } from "react-icons/ci";
import { FaRankingStar } from "react-icons/fa6";

export default function TentangPage() {
  return (
    <>
      <div className="page-hero">
        <div className="hero-badge">Dokumentasi</div>
        <h1>Tentang Sistem</h1>
        <p>Informasi lengkap tentang metode SAW, cara perhitungan, referensi jurnal, dan identitas pengembang.</p>
      </div>

      <div className="about-layout">
        <div className="about-content">
          <div className="formula-section" data-reveal="up">
            <h3>Apa itu SAW?</h3>
            <p>Simple Additive Weighting (SAW) adalah metode pengambilan keputusan multi-kriteria yang paling banyak digunakan. Metode ini mencari penjumlahan terbobot dari rating kinerja pada setiap alternatif di semua atribut.</p>
            <p>Konsepnya sederhana, mudah dipahami, komputasinya efisien, dan memiliki kemampuan untuk mengukur kinerja relatif dari alternatif-alternatif keputusan dalam bentuk matematis yang sederhana <em style={{ color: 'var(--text-muted)' }}>(MacCrimmon, 1968)</em>.</p>
          </div>

          <div className="formula-section" data-reveal="up">
            <h3><RiFormula />  Rumus & Langkah Perhitungan</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}><strong style={{ color: 'var(--text)' }}>Langkah 1 — Tentukan Kriteria (Ci)</strong></p>
            <div className="formula-block">
              <em>C1</em> = Harga Motor &#8594; atribut <strong>Cost</strong><br />
              <em>C2</em> = Kapasitas Tangki &#8594; atribut <strong>Benefit</strong><br />
              <em>C3</em> = Volume Silinder (CC) &#8594; atribut <strong>Benefit</strong>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem', marginTop: '1.2rem' }}><strong style={{ color: 'var(--text)' }}>Langkah 2 — Tentukan Prioritas (Bobot W)</strong></p>
            <div className="formula-block">W = (<strong>w1</strong>, <strong>w2</strong>, <strong>w3</strong>) = (5, 3, 4)</div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
              Harga = 5 (prioritas tertinggi), Tangki = 3, CC = 4. Pengguna dapat menyesuaikan prioritas ini di Kalkulator SAW.
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem', marginTop: '1.2rem' }}><strong style={{ color: 'var(--text)' }}>Langkah 3 — Normalisasi Matriks (rij)</strong></p>
            <div className="formula-block">
              r<sub>ij</sub> = x<sub>ij</sub> / Max(x<sub>ij</sub>) → Benefit<br />
              r<sub>ij</sub> = Min(x<sub>ij</sub>) / x<sub>ij</sub> → Cost
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem', marginTop: '1.2rem' }}><strong style={{ color: 'var(--text)' }}>Langkah 4 — Hitung Nilai Preferensi (Vi)</strong></p>
            <div className="formula-block">
              V<sub>i</sub> = Σ ( w<sub>j</sub> * r<sub>ij</sub> )<br />
              V<sub>i</sub> = 5*r<sub>C1</sub> + 3*r<sub>C2</sub> + 4*r<sub>C3</sub><br /><br />
              <strong>Alternatif dengan Vi terbesar = Rekomendasi Terbaik</strong>
            </div>
          </div>

          <div className="formula-section" data-reveal="up">
            <h3><BsFillJournalBookmarkFill />  Referensi</h3>
            <ul className="ref-list">
              {[
                ['Sarmadi & Effiyaldi (2018)', 'Analisis dan Perancangan Sistem Pendukung Keputusan Pemilihan Kendaraan Roda Dua Menggunakan Metode SAW. Jurnal Manajemen Sistem Informasi Vol.3, No.1.'],
                ['MacCrimmon, K.R. (1968)', 'Decision Making Among Multiple-Attribute Alternatives: A Survey and Consolidated Approach. RAND Memorandum.'],
                ['Turban, E., Aronson, J.E. & Liang, T.T. (2005)', 'Decision Support Systems and Intelligent Systems. Prentice Hall.'],
                ['Kusrini & Alter (2007)', 'Sistem Penunjang Keputusan — sistem informasi interaktif yang menyediakan informasi, pemodelan, dan pemanipulasian data.'],
                ['Adhi Putra Guntur (2014)', 'Sistem Pendukung Keputusan Pemilihan Kendaraan Roda Dua SAW.'],
              ].map(([author, desc]) => (
                <li key={author} data-reveal="left"><strong>{author}</strong>{desc}</li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <div className="profile-card" data-reveal="scale" style={{ marginBottom: '1.5rem' }}>
            <div className="profile-avatar">OB</div>
            <div className="profile-name">Ogi Bastian</div>
            <div className="profile-detail">Fakultas Teknik dan Informatika<br />Universitas PGRI Semarang</div>
          </div>

          <div className="formula-section" data-reveal="up">
            <h3>Alur Perhitungan SAW</h3>
            <div className="flow-steps">
              {[['01','Input Data','Masukkan data alternatif motor beserta nilai tiap kriteria'],['02','Tentukan Prioritas','Atur tingkat kepentingan Harga, Tangki, dan CC. Bobot jurnal: Harga 5, Tangki 3, CC 4'],['03','Normalisasi','Hitung rij menggunakan rumus benefit atau cost'],['04','Hitung Vi','Kalikan bobot dengan nilai normalisasi lalu jumlahkan'],['05','Ranking','Urutkan dari Vi terbesar. Motor dengan Vi tertinggi = terbaik']].map(([num, title, desc]) => (
                <div key={num} className="flow-step" data-reveal="up" data-num={num}>
                  <h4>{title}</h4>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="info-card" data-reveal="right">
            <h3>Navigasi Cepat</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
              <Link href="/app/data" className="btn-secondary" style={{ textAlign: 'center' }}><IoStatsChart color='#fbff2a'/> Data Motor</Link>
              <Link href="/app/hitung" className="btn-secondary" style={{ textAlign: 'center' }}><CiCalculator2 color='#fbff2a'/> Kalkulator SAW</Link>
              <Link href="/app/hasil" className="btn-secondary" style={{ textAlign: 'center' }}><FaRankingStar color='#fbff2a'/> Ranking</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
