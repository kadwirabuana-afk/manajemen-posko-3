export type RadioStationCategory = 'Semua' | 'Info & Lalin' | 'Musik';

export interface BantenRadioStation {
  id: string;
  name: string;
  frequency: string;
  city: string;
  category: Exclude<RadioStationCategory, 'Semua'>;
  tagline: string;
  streamUrl: string;
}

export const BANTEN_RADIO_STATIONS: BantenRadioStation[] = [
  {
    id: 'rri-banten-pro1',
    name: 'RRI Pro 1 Banten',
    frequency: '94.9 FM',
    city: 'Serang, Banten',
    category: 'Info & Lalin',
    tagline: 'Informasi Daerah Banten, Cuaca & Layanan Publik',
    streamUrl: 'https://stream-node0.rri.co.id/streaming/36/9036/rribantenpro1.mp3',
  },
  {
    id: 'rri-banten-pro2',
    name: 'RRI Pro 2 Banten',
    frequency: '101.6 FM',
    city: 'Serang, Banten',
    category: 'Musik',
    tagline: 'Musik Hits, Hiburan & Kreativitas Muda Banten',
    streamUrl: 'https://stream-node0.rri.co.id/streaming/36/9036/rribantenpro2.mp3',
  },
  {
    id: 'pass-fm-cilegon',
    name: 'PASS FM Cilegon',
    frequency: '107.7 FM',
    city: 'Cilegon, Banten',
    category: 'Musik',
    tagline: 'Musik & Info Aktual Koridor Cilegon–Merak',
    streamUrl: 'https://eradio.web.id/passfm',
  },
  {
    id: 'heartline-tangerang',
    name: 'Heartline FM Tangerang',
    frequency: '100.6 FM',
    city: 'Tangerang, Banten',
    category: 'Info & Lalin',
    tagline: 'Info Lalu Lintas Tangerang Raya & Musik Inspiratif',
    streamUrl: 'https://stream.heartline.co.id:8443/heartline_tangerang',
  },
  {
    id: 'elshinta-banten',
    name: 'Radio Elshinta',
    frequency: '90.0 FM',
    city: 'Jabodetabek–Banten',
    category: 'Info & Lalin',
    tagline: 'Berita Terkini & Laporan Arus Lalu Lintas Real-Time',
    streamUrl: 'https://stream-ssl.arenastreaming.com:8000/jakarta',
  },
  {
    id: 'krakatau-fm',
    name: 'Radio Krakatau FM',
    frequency: '99.7 FM',
    city: 'Merak–Selat Sunda',
    category: 'Info & Lalin',
    tagline: 'Info Penyeberangan Selat Sunda & Musik Pilihan',
    streamUrl: 'https://stream1.bskmedia.net/listen/jaringan_lampung/krakatau',
  },
  {
    id: 'mettaswara-indo',
    name: 'Mettaswara Pop Indonesia',
    frequency: 'Digital Banten',
    city: 'Tangerang Raya',
    category: 'Musik',
    tagline: 'Lagu Pop Indonesia Non-Stop Teman Piket Posko',
    streamUrl: 'https://mettaswara.com:8700/indo',
  },
  {
    id: 'mettaswara-slowrock',
    name: 'Mettaswara Slow Rock',
    frequency: 'Digital Banten',
    city: 'Tangerang Raya',
    category: 'Musik',
    tagline: 'Slow Rock Klasik Pengusir Kantuk Shift Malam',
    streamUrl: 'https://mettaswara.com:8700/slowrock',
  },
  {
    id: 'mettaswara-hits',
    name: 'Mettaswara Top Hits',
    frequency: 'Digital Banten',
    city: 'Tangerang Raya',
    category: 'Musik',
    tagline: 'Top Chart Hits 24 Jam Non-Stop',
    streamUrl: 'https://mettaswara.com:8700/hits',
  },
];
