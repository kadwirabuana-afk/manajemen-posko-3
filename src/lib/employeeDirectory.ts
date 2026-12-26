import type {CustomDishubEmployee, OrgOfficial, OrgUnitCode} from '../types/posko';

export interface DishubEmployeeRecord {
  no: number;
  employeeId?: string;
  sourceBaseId?: string;
  name: string;
  nip: string;
  rankOrGroup?: string;
  agency?: string;
  isCustom?: boolean;
  customId?: string;
  jabatan?: string;
  unit?: string;
  unitCode?: OrgUnitCode;
  officialId?: string;
}

export function getDeterministicBaseEmployeeId(no: number): string {
  return `base_emp_${String(no).padStart(3, '0')}`;
}

export const DISHUB_BANTEN_EMPLOYEES: DishubEmployeeRecord[] = [
  {no: 1, name: 'AANG ASEP SAEPUDIN, SE', nip: '19890808 202521 1 054'},
  {no: 2, name: 'AANG SEJATI', nip: '19720403 202521 1 017'},
  {no: 3, name: 'AAP SURYANA', nip: '19870805 202521 1 035'},
  {no: 4, name: 'ABDUL AJID', nip: '19850315 202521 1 037'},
  {no: 5, name: 'ABDUL ROSYID', nip: '19741005 202521 1 023'},
  {no: 6, name: 'ABDULLAH AZZAKI', nip: '19840803 202521 1 025'},
  {no: 7, name: 'ACENG SYARIFUDIN', nip: '19671021 202521 1 002'},
  {no: 8, name: 'ACENG TAUFIQ', nip: '19850414 202521 1 052'},
  {no: 9, name: 'ACEP', nip: '19920209 202521 1 016'},
  {no: 10, name: 'ACHMAD LUKMAN HAKIM, S.Kom', nip: '19750917 201410 1 001'},
  {no: 11, name: 'ADE ARIF SARIFUDIN', nip: '19760804 201410 1 001'},
  {no: 12, name: 'ADE FATUROHMAN, SE', nip: '19860412 202521 1 033'},
  {no: 13, name: 'ADE NURHAEDI', nip: '19910504 202521 1 033'},
  {no: 14, name: 'ADE NURYASIN, S.E., M.Si', nip: '19780105 200112 1 001'},
  {no: 15, name: 'ADE ROHAYADDI', nip: '19860116 202521 1 027'},
  {no: 16, name: 'ADE RUHYA WIJAYA', nip: '19880830 202521 1 118'},
  {no: 17, name: 'ADE SANTANI', nip: '19700127 201410 1 001'},
  {no: 18, name: 'ADE SYAMSUDIN', nip: ''},
  {no: 19, name: 'AGUS', nip: '19670109 201410 1 001'},
  {no: 20, name: 'AGUS MAIRUHANDA', nip: '19860502 202521 1 057'},
  {no: 21, name: 'AGUS MULYADI', nip: '19730809 202521 1 014'},
  {no: 22, name: 'AGUS MULYANA, S.E', nip: '19780810 200801 1 009'},
  {no: 23, name: 'AGUS RACHMATULLAH', nip: '19710818 202521 1 048'},
  {no: 24, name: 'AGUS SONI FIRDAUS, S.E', nip: '19851122 202521 1 014'},
  {no: 25, name: 'AGUS SULHI, SE.,M.M', nip: '19750808 200112 1 006'},
  {no: 26, name: 'AHMAD BABAY BAEDOWI', nip: '19790812 201409 1 001'},
  {no: 27, name: 'AHMAD RIPAI, S.H', nip: '19760518 200212 1 005'},
  {no: 28, name: 'AHMAD SANUSI', nip: '19750806 202521 1 082'},
  {no: 29, name: 'AHMAD SYAIFUL ANWAR', nip: ''},
  {no: 30, name: 'AHMAD TURMUDI', nip: '19840607 202521 1 032'},
  {no: 31, name: 'AKHMAD FAUZI', nip: '19770502 202521 1 027'},
  {no: 32, name: 'AKHMAD QODIR', nip: '19830706 202521 1 037'},
  {no: 33, name: 'AKHMAD SUBAKTI, S.E', nip: '19800823 200902 1 003'},
  {no: 34, name: 'AKHMAD UMAEMI', nip: ''},
  {no: 35, name: 'ALDI FIRALDI, S.Sos', nip: '19960328 202521 1 027'},
  {no: 36, name: 'ALDI MOHAMAD PRINALDI, S.E., M.M', nip: '19760412 200112 1 002'},
  {no: 37, name: 'ALFIKAR PERMANA YUDA W', nip: '19940108 202521 1 020'},
  {no: 38, name: 'ANDA SUDARSONO', nip: ''},
  {no: 39, name: 'ANDI ARIFIN', nip: '19820822 201410 1 001'},
  {no: 40, name: 'ANDI RUSTANDI', nip: '19730702 201410 1 001'},
  {no: 41, name: 'ANDRI MAULANA', nip: '19790917 202521 1 020'},
  {no: 42, name: 'ANDRIAN WICAKSONO', nip: '19780528 202521 1 020'},
  {no: 43, name: 'ANDRIANSYAH, SM', nip: ''},
  {no: 44, name: 'ANDRIE NOVALIAN SUPANDI, S.E', nip: '19881107 202521 1 059'},
  {no: 45, name: 'ANDRIK KURNIAWAN, S.M', nip: ''},
  {no: 46, name: 'ANDRIYANTO', nip: '19820901 202521 1 118'},
  {no: 47, name: 'ANDRIYANTO, S.Kom', nip: '19920511 202521 1 145'},
  {no: 48, name: 'ANGGA ALIF UTAMA', nip: '19970720 202521 1 019'},
  {no: 49, name: 'ANGGA SETIAWAN', nip: '19880415 202521 1 046'},
  {no: 50, name: 'ANIS KHOERUNISA, S.M', nip: '19950310 202521 2 036'},
  {no: 51, name: 'ANIS PUAD, S.E', nip: '19871030 202521 1 041'},
  {no: 52, name: 'ANJAS', nip: '19770605 202521 1 029'},
  {no: 53, name: 'ANTON SUTANTO, S.Kom', nip: '19780523 200801 1 003'},
  {no: 54, name: 'ANWAR JAUHARI, S.IP', nip: '19820309 201410 1 001'},
  {no: 56, name: 'ARDI ARAFAH, S.Sos', nip: '19811125 201101 1 001'},
  {no: 55, name: 'APIK SORITUA, ST., M.M', nip: '19771218 201001 1 001'},
  {no: 57, name: 'ARI DWIYANTO, S.E', nip: '19771021 202521 1 021'},
  {no: 58, name: 'ARIEF BAHTIAR HAKIM, SE', nip: ''},
  {no: 59, name: 'ARIF RAHMAT HIDAYAT', nip: '19840905 201409 1 001'},
  {no: 60, name: 'ARIP ROHMAN, S.Pd', nip: ''},
  {no: 61, name: 'ARIS PRIATNA', nip: '19760117 200112 1 002'},
  {no: 62, name: 'ARRY NUGRAHA', nip: ''},
  {no: 63, name: 'ASEP', nip: '19851121 202521 1 021'},
  {no: 64, name: 'ASEP AWALUDIN', nip: '19891218 202521 1 029'},
  {no: 65, name: 'H. ASEP FAIZAL', nip: '19890501 202521 1 040'},
  {no: 66, name: 'ASEP HARUN', nip: ''},
  {no: 67, name: 'ASEP MAULANA', nip: '19900813 202521 1 028'},
  {no: 68, name: 'ASEP SAEFUL BAHRI', nip: '19791207 202521 1 020'},
  {no: 69, name: 'ASEP SAIFUDIN', nip: ''},
  {no: 70, name: 'ATIFATU ROSIDAH, S.E', nip: '19910205 202521 2 031'},
  {no: 71, name: 'ATMAJA', nip: '19860310 202521 1 033'},
  {no: 72, name: 'BABAY SEHABUDIN, S.E', nip: '19720613 200112 1 001'},
  {no: 73, name: 'BAKTI NUR HIDAYAT', nip: '19720427 202521 1 041'},
  {no: 74, name: 'BAMBANG IRAWAN', nip: '19681212 202521 1 005'},
  {no: 75, name: 'BAYU ADI PUTRANTO, S.E., M.M', nip: '19850623 200912 1 002'},
  {no: 76, name: 'BUCE RAYAGUNG', nip: '19860830 202521 1 021'},
  {no: 77, name: 'BUDI IPIN SUPYANTO, ST., M.Si', nip: '19731024 200701 1 003'},
  {no: 78, name: 'BUNYANI', nip: '19870715 202521 1 204'},
  {no: 79, name: 'CECE GARNIWA', nip: '19780311 202521 1 018'},
  {no: 80, name: 'CECEP, S.E', nip: '19800317 201410 1 001'},
  {no: 81, name: 'CECEP RUSDIANTO', nip: '19840515 202521 1 043'},
  {no: 82, name: 'CECEP SOPIAN', nip: '19890910 202521 1 034'},
  {no: 83, name: 'CEPY HIDAYAT, A.Md', nip: '19801105 202521 1 024'},
  {no: 84, name: 'CUCU SUPRIATNA, S.Pd.I', nip: '19760812 202521 1 023'},
  {no: 85, name: 'DAIYAH, SE', nip: '19880617 202521 2 027'},
  {no: 86, name: 'Drs. DANI HENDRA', nip: '19720602 199202 1 001'},
  {no: 87, name: 'DANI SYAHRIL MUSLIM, S.DS', nip: '19830725 202521 1 031'},
  {no: 88, name: 'DEDE GUNADI, S.IP', nip: '19670911 198903 1 011'},
  {no: 89, name: 'DEDE SULAEMAN, S.E', nip: '19860205 202521 1 063'},
  {no: 90, name: 'DEDEN DAHLANI', nip: '19940415 202521 1 029'},
  {no: 91, name: 'DEDEN EPENDY', nip: '19800502 202521 1 030'},
  {no: 92, name: 'DEDEN HENDRAWAN, M.Si', nip: '19740304 200604 1 006'},
  {no: 93, name: 'DEDEN IRAWAN, A.Md', nip: '19790629 201001 1 008'},
  {no: 94, name: 'DEDEN PERMANA', nip: '19900408 202521 1 030'},
  {no: 95, name: 'DEDY HERMAWAN', nip: '19770108 201410 1 001'},
  {no: 96, name: 'DENA MARIA, S.Sos', nip: '19880315 202521 2 041'},
  {no: 97, name: 'DENI ARYANTO', nip: '19931006 202521 1 048'},
  {no: 98, name: 'DEVI NOURMA RALI MARTHA DENA, S.E', nip: '19860305 202521 2 036'},
  {no: 99, name: 'DEWI SARTIKA, SE., M.AK', nip: '19811010 201101 2 001'},
  {no: 100, name: 'DIAN MARDIANTI, S. Sos', nip: '19900426 202521 2 024'},
  {no: 101, name: 'DIDI UBAEDI', nip: '19910412 202521 1 036'},
  {no: 102, name: 'DIKI WIRABUANA', nip: '19810601 202521 1 041'},
  {no: 103, name: 'DINDIN WIJAYA', nip: '19820511 202521 1 032'},
  {no: 104, name: 'DJULI ALDI PRATAMA', nip: '19970724 202521 1 018'},
  {no: 105, name: 'DODI SUKMAWIJAYA', nip: '19871005 202521 1 033'},
  {no: 106, name: 'DODI WAHDIAT', nip: '19790620 202521 1 020'},
  {no: 107, name: 'DOMO SUHARJONO HIDAYAT, SE', nip: '19830207 202521 1 029'},
  {no: 108, name: 'DUDY HERDIANA, A.Md LLAJ', nip: '19900720 201503 1 001'},
  {no: 109, name: 'DWI ARTIKA NINGSIH, A.Md', nip: '19850822 202521 2 018'},
  {no: 110, name: 'DWI UTAMI ARIFAH, SE.,M.Si', nip: '19701228 200112 2 001'},
  {no: 111, name: 'ECEP ZAZULI ILMAN', nip: '19790505 201410 1 001'},
  {no: 112, name: 'ECHA MUTIYA SARI', nip: '19871006 202521 2 031'},
  {no: 113, name: 'EDI JUNAEDI', nip: '19700816 202521 1 010'},
  {no: 114, name: 'EFUL SAEFULLOH, S.E', nip: '19910311 202521 1 035'},
  {no: 115, name: 'EKA BRAMANTIA', nip: ''},
  {no: 116, name: 'EKA HERYANTO', nip: '19720615 202521 1 023'},
  {no: 117, name: 'EKO FEBRIYANTO', nip: ''},
  {no: 118, name: 'EKO SULISTIONO', nip: '19780614 202521 1 026'},
  {no: 119, name: 'ENTIS BASARI ILYAS, S.Pd., M.M', nip: '19690408 199003 1 001'},
  {no: 120, name: 'ENTIS SUTISNA', nip: '19751009 202521 1 012'},
  {no: 121, name: 'ENTUS HABIBI', nip: '19870407 202521 1 034'},
  {no: 122, name: 'EPAN SOPIANA, S.E', nip: '19850110 202521 1 038'},
  {no: 123, name: 'ERIAN DESIAN KUSUMAH, A.Md', nip: '19761223 202521 1 016'},
  {no: 124, name: 'ERIK HENDRIANA, S.E', nip: '19921223 202521 1 049'},
  {no: 125, name: 'ERIK HERLAMBANG, ST., M.M', nip: '19700827 200112 1 002'},
  {no: 126, name: 'ERNA MARDHIANA, S.E', nip: '19761005 200604 2 020'},
  {no: 127, name: 'ERWIN PRIYATNA, S.Kom', nip: '19720124 201101 1 001'},
  {no: 128, name: 'EVA DWIYANTI, S.E', nip: '19820506 200604 2 018'},
  {no: 129, name: 'EVI FARHATI, S.E', nip: '19870719 202521 2 053'},
  {no: 130, name: 'FAHRUL SAEFULLAH', nip: '19930930 202521 1 029'},
  {no: 131, name: 'FAHRUROJI, S.E. Sy', nip: '19880622 202521 1 031'},
  {no: 132, name: 'FAJAR FIRDAUS', nip: '19800110 202521 1 249'},
  {no: 133, name: 'FAKHRU ROZI', nip: '19900909 202521 1 085'},
  {no: 134, name: 'FAOJI, S.M', nip: '19710106 202521 1 013'},
  {no: 135, name: 'FATHONI', nip: '19750603 202521 1 017'},
  {no: 136, name: 'FAZRIN PANDU PRAMESTA', nip: '19930421 202521 1 030'},
  {no: 137, name: 'FHARIDA KUSUMAWATI, S.Kom., M.Si', nip: '19770221 200112 2 001'},
  {no: 138, name: 'FIRMAN PRATAMA', nip: '19950428 202521 1 020'},
  {no: 139, name: 'FIRMANSYAH, S.I.P', nip: '19920112 202521 1 033'},
  {no: 140, name: 'FITRI ANDRIYANI, S.Sos', nip: '19930320 202521 2 032'},
  {no: 141, name: 'FITRIA WAHYUNINGSIH, S.A.P', nip: '19940318 202521 2 033'},
  {no: 142, name: 'FUAD ZAKIUDIN', nip: '19780731 202521 1 016'},
  {no: 143, name: 'G. TRI PRASETYO', nip: '19760524 202521 1 019'},
  {no: 144, name: 'GILANG HIZAL, A.Md', nip: '19910217 202521 1 022'},
  {no: 145, name: 'HAELUZEN', nip: ''},
  {no: 146, name: 'HANDIYANSAH PERMANA, S.E', nip: '19890201 202521 1 042'},
  {no: 147, name: 'HASAN BASRI ADI SYURIA', nip: '19891223 202521 1 036'},
  {no: 148, name: 'HEMI', nip: '19810310 202521 1 034'},
  {no: 149, name: 'HENDI AHMADI', nip: '19830528 201409 1 001'},
  {no: 150, name: 'HENDI HAERUKI', nip: '19880307 202521 1 029'},
  {no: 151, name: 'HENDRA, S.E', nip: '19890201 202521 1 073'},
  {no: 152, name: 'HENDRA GUNAWAN, S.E', nip: '19830409 202521 1 031'},
  {no: 153, name: 'HENDRIYANA SUHENDAR, S.E', nip: '19840614 202521 1 028'},
  {no: 154, name: 'HERI IRAWAN', nip: '19820413 201410 1 001'},
  {no: 155, name: 'HUTFI, S.T', nip: '19830723 201001 1 006'},
  {no: 156, name: 'IBNU ABDILLAH, S.E', nip: '19770214 200801 1 004'},
  {no: 157, name: 'IDA JOHARIYANTI, S.E', nip: '19791121 200212 2 005'},
  {no: 158, name: 'IIS IRWANA', nip: '19790707 202521 1 027'},
  {no: 159, name: 'IKBAL HAMBALI, S.Pd', nip: '19871115 202521 1 032'},
  {no: 160, name: 'IKIN SODIKIN', nip: '19800929 201410 1 001'},
  {no: 161, name: 'IKRO BUDIMAN', nip: '19770604 202521 1 022'},
  {no: 162, name: 'ILSA IMAN NULLOH, S.M', nip: '19980616 202521 1 021'},
  {no: 163, name: "IMA SU'IMAH, S.IP", nip: '19761225 200112 2 002'},
  {no: 164, name: 'IMAM ADI PRIBADI, S.Sos., M.Si', nip: '19740131 199303 1 003'},
  {no: 165, name: 'IMAM MANGGALA, S.M', nip: '19910604 202521 1 079'},
  {no: 166, name: 'IMAN NURMAWAN', nip: '19850126 202521 1 025'},
  {no: 167, name: 'IMAN SUJANA', nip: ''},
  {no: 168, name: 'IMAN WAHYU, S.E., M.Si', nip: '19750628 200112 1 003'},
  {no: 169, name: 'IMRON SOLIHIN', nip: '19950824 202521 1 021'},
  {no: 170, name: 'INDANG AYU, S.Sos', nip: '19880504 202521 2 052'},
  {no: 171, name: 'INDRAYATNA', nip: '19820222 202521 1 034'},
  {no: 172, name: 'INDRIA DWI SUSANTO', nip: ''},
  {no: 173, name: 'IPUL SAEFULLAH', nip: '19830101 202521 1 072'},
  {no: 174, name: 'IRMA AMALIA YULIANTI, S.E', nip: '19910729 202521 2 028'},
  {no: 175, name: 'IRNA AGUSTINA, S.M', nip: '19970826 202012 2 017'},
  {no: 176, name: 'IROS RAHMAWATI, S.Ak', nip: '19950818 202521 2 041'},
  {no: 177, name: 'IRVAN RIANTO', nip: '19920930 202521 1 021'},
  {no: 178, name: 'ISMANSYAH', nip: '19750404 202521 1 020'},
  {no: 179, name: 'ISRO, S.E', nip: '19850103 202521 1 023'},
  {no: 180, name: 'IWAN KLIWON SOFIAN, S.H', nip: '19741217 200112 1 004'},
  {no: 181, name: 'JAJANG PRIYATNA', nip: '19890117 202521 1 034'},
  {no: 182, name: 'JANTI HARLIMAH, S. Kom', nip: '19720531 200112 2 001'},
  {no: 183, name: 'JAZULI', nip: '19780725 202521 1 015'},
  {no: 184, name: 'JOKO SANTOSO, S.T', nip: '19780414 201001 1 007'},
  {no: 185, name: 'JOKO SUSILO, A.Md', nip: '19810217 202521 1 023'},
  {no: 186, name: 'JUNAEDI', nip: '19790206 202521 1 025'},
  {no: 187, name: 'JUNAEDI AJIS', nip: '19920918 202521 1 028'},
  {no: 188, name: 'JUPAEDI', nip: ''},
  {no: 189, name: 'KARWATA', nip: '19750906 201410 1 002'},
  {no: 190, name: 'KARYANI', nip: '19750908 202521 1 064'},
  {no: 191, name: 'KHOIRUL ANWAR', nip: ''},
  {no: 192, name: 'KHOLID, S.Ag., M.Si', nip: '19710209 200112 1 005'},
  {no: 193, name: 'KHUMAEDI', nip: '19731112 201410 1 001'},
  {no: 194, name: 'KIKI RAHAYU, S.Mn', nip: '19810201 201409 2 001'},
  {no: 195, name: 'KUSEN', nip: '19790110 202521 1 106'},
  {no: 196, name: 'LINDAWATI, S.Kom', nip: '19840517 201001 2 003'},
  {no: 197, name: 'LISTIYANTO', nip: '19710928 202521 1 001'},
  {no: 198, name: 'LUKMAN HAKIM, S.T', nip: '19710315 200212 1 005'},
  {no: 199, name: 'M. KAHFI MAULANA, A.Md, MTrU', nip: '19801225 202521 2 028'},
  {no: 200, name: 'M. RISAL RAPASIDO. W.W', nip: '19980330 202521 1 063'},
  {no: 201, name: 'MAHMUD', nip: '19750607 202521 1 015'},
  {no: 202, name: 'MAKSUM', nip: '19660904 201410 1 001'},
  {no: 203, name: 'MAMAY SUHERMAN', nip: '19770505 202521 1 032'},
  {no: 204, name: 'MARIA HIKMAYATI, SE', nip: '19890722 202521 2 031'},
  {no: 205, name: 'MARSIM', nip: ''},
  {no: 206, name: 'MAS ADAM BUDIMAN', nip: '19741010 202521 1 032'},
  {no: 207, name: 'MAYA SARI, S.E', nip: '19820815 202521 2 017'},
  {no: 208, name: 'MOCH. ARIFIN AFRIANA, S.E', nip: '19800407 201001 1 018'},
  {no: 209, name: 'MOCH.NURHENDRI, S.Pd.I', nip: '19810512 202521 1 023'},
  {no: 210, name: 'MOCH. RIZZA MARDIAWAN, A.Md', nip: '19920301 202521 1 137'},
  {no: 211, name: 'MOCHAMAD KAROM', nip: '19701211 202521 1 014'},
  {no: 212, name: 'MOCHAMMAD NUR FADLILLAH', nip: '19980925 202521 1 011'},
  {no: 213, name: 'MOH. AMIN, S.Sos', nip: '19670205 198801 1 002'},
  {no: 214, name: 'MOHAMAD NURDIN, S.E', nip: '19660315 198803 1 014'},
  {no: 215, name: 'MOHAMAD RIZZA FERDIANSYAH, S.E', nip: '19891012 202521 1 025'},
  {no: 216, name: 'MOHAMAD SETIYADI', nip: '19840718 202521 1 018'},
  {no: 217, name: 'MOHAMAD YAHYA', nip: ''},
  {no: 218, name: 'MOKHAMAD SYAMSUL MAARIF', nip: '19731225 202521 1 012'},
  {no: 219, name: 'MUAMAR', nip: '19850125 202521 1 024'},
  {no: 220, name: 'MUHAMAD', nip: '19740202 202521 1 023'},
  {no: 221, name: 'MUHAMAD AHIR', nip: '19930420 202521 1 046'},
  {no: 222, name: 'MUHAMAD LUKI BAEHAKIKI, S.Ak', nip: '19970415 202521 1 017'},
  {no: 223, name: 'MUHAMAD SYARIF MAULANA, S.M', nip: '19920225 202521 1 022'},
  {no: 224, name: 'MUHAMMAD SYAHREZA FAHLEVI, S.M', nip: '19921104 202521 1 023'},
  {no: 225, name: 'MUHILI, S.E', nip: '19801209 202521 1 030'},
  {no: 226, name: 'MUHTADI', nip: ''},
  {no: 227, name: 'MUNAWAROH, S.M', nip: '19910409 202521 2 062'},
  {no: 228, name: 'NANA CASNA', nip: ''},
  {no: 229, name: 'NANA MARYANA', nip: '19920721 202521 1 024'},
  {no: 230, name: 'NANANG R. HIDAYAT', nip: '19800521 201001 1 010'},
  {no: 231, name: 'NASRUDIN, S.M', nip: '19900723 202521 1 062'},
  {no: 232, name: 'NIA SAFITRI, S.M', nip: '19970312 202521 2 029'},
  {no: 233, name: 'NIDYA RAHAYU PUTRI', nip: '19830419 202521 2 024'},
  {no: 234, name: 'NOVA SEVTIA LESTARI, S.Sos', nip: '19930908 202521 2 029'},
  {no: 235, name: 'NURDI', nip: '19800404 201411 1 001'},
  {no: 236, name: 'NURHASIM, S.M', nip: '19811117 202521 1 038'},
  {no: 237, name: 'NURKHOLIFAH, S.E', nip: '19911205 202521 2 042'},
  {no: 238, name: 'NURMAWATI, SE,. M.M', nip: '19790525 200801 2 006'},
  {no: 239, name: 'NURSAPTIANTI, S.E', nip: '19900310 202521 2 043'},
  {no: 240, name: 'NUZULIA RAHMAWATI, S.Ak', nip: '19950216 202521 2 045'},
  {no: 241, name: 'ONY SUSANTO', nip: '19701126 202521 1 003'},
  {no: 242, name: 'OPI RAFIUN NAJIKH, S.Kom., M.Si', nip: '19810403 201101 1 001'},
  {no: 243, name: 'OPIK TAUFIK', nip: ''},
  {no: 244, name: 'PATUROHMAN', nip: '19860424 202521 1 033'},
  {no: 245, name: 'PATWA SUMARNA', nip: '19770601 202521 1 019'},
  {no: 246, name: 'PITROTUL HASANAH, S.E', nip: '19910731 202521 2 031'},
  {no: 247, name: 'RACHMAT PITRAHANA, S.E', nip: '19890506 202521 1 042'},
  {no: 248, name: 'RADEN IQBAL ANUGRAH SAPUTRA, S.E', nip: '19881004 202521 1 027'},
  {no: 249, name: 'RADEN MUHAMMAD FAKHRI RUSLIZHAR', nip: '19970325 202521 1 033'},
  {no: 250, name: 'RAHMAT GUNAWAN, S.IP,S.Mn., M.M', nip: '19730706 200112 1 002'},
  {no: 251, name: 'RAHMAT HIDAYAT', nip: '19720225 202521 1 010'},
  {no: 252, name: 'RAHMATULLAH, S.Kom', nip: '19740903 200112 1 006'},
  {no: 253, name: 'RAHMATULLAH', nip: '19940503 202521 1 049'},
  {no: 254, name: 'RANI INDRIYANI ARIEF, A.Md', nip: '19851202 201001 2 004'},
  {no: 255, name: 'RATU SHELLI OKTAVIANI, S. Sos', nip: '19931015 202521 2 032'},
  {no: 256, name: 'RATU YULIA NINGSIH, SH., M.A', nip: '19780723 200212 2 005'},
  {no: 257, name: 'RAZIF GANDI, S.E', nip: '19870308 202521 1 037'},
  {no: 258, name: 'RENGGI REGIANA MAULANA', nip: '19880307 202521 1 030'},
  {no: 259, name: 'RIFTAN JOHANTHARA SURYA', nip: ''},
  {no: 260, name: 'RINA PEBRIANA, S.E', nip: '19850212 202521 2 038'},
  {no: 261, name: 'RISA UTAMI, S.AP', nip: '19890728 202521 2 030'},
  {no: 262, name: 'ROBI', nip: '19730701 202521 1 020'},
  {no: 263, name: 'ROHMAN, SE', nip: '19680122 201409 1 001'},
  {no: 264, name: 'ROHMAN', nip: '19720112 201410 1 001'},
  {no: 265, name: 'ROMI', nip: '19840515 202521 1 044'},
  {no: 266, name: 'ROMI SYAHRIAL', nip: '19840807 201409 1 002'},
  {no: 267, name: 'ROMLI', nip: ''},
  {no: 268, name: 'RUDI AGUS SETIAWAN', nip: '19800614 202521 1 021'},
  {no: 269, name: 'RULI HERDIANA, SE', nip: '19790724 202521 1 015'},
  {no: 270, name: 'SAEPUDIN, S.Pd', nip: '19910402 202521 1 167'},
  {no: 271, name: 'SAMANI, S.H', nip: '19680213 200212 1 002'},
  {no: 272, name: 'SAMIN', nip: '19910101 202521 1 087'},
  {no: 273, name: 'SAMSUDIN', nip: '19880507 202521 1 039'},
  {no: 274, name: 'SANIRA', nip: '19770301 202521 1 020'},
  {no: 275, name: 'SARIFUDIN', nip: '19850102 202521 1 036'},
  {no: 276, name: 'SENI', nip: '19681202 202521 1 006'},
  {no: 277, name: 'Drs. SIPRIANO MONIZ GONCALVES', nip: '19651024 199303 1 002'},
  {no: 278, name: 'SITI HAERANI', nip: '19980304 202521 2 018'},
  {no: 279, name: 'SITI MAROH, S.E., M.E', nip: '19790403 200212 2 001'},
  {no: 280, name: 'SITI MARYAM, S.M', nip: '19931221 202521 2 031'},
  {no: 281, name: 'SOBARI', nip: '19820318 202521 1 053'},
  {no: 282, name: 'SOLEHUDDIN', nip: '19800805 201410 1 001'},
  {no: 283, name: 'SOLIHIN', nip: '19840914 202521 1 029'},
  {no: 284, name: 'SOMADY SUBANDI', nip: '19810811 201410 1 001'},
  {no: 285, name: 'SOPIAN', nip: '19880510 202521 1 192'},
  {no: 286, name: 'SRI CAHYATI, S.E', nip: '19760429 200801 2 003'},
  {no: 287, name: 'SUBLI', nip: ''},
  {no: 288, name: 'SUFRIYANTO ASSAGAF, S.E', nip: '19690910 199203 1 007'},
  {no: 289, name: 'SUHERDIANA', nip: '19830110 202521 1 031'},
  {no: 290, name: 'SUHERI', nip: '19810105 202521 1 027'},
  {no: 291, name: 'SULKHI', nip: '19940205 202521 1 033'},
  {no: 292, name: 'SUMIARSIH, S.E', nip: '19880410 202521 2 031'},
  {no: 293, name: 'SUNARTO, S.M', nip: '19800503 202521 1 045'},
  {no: 294, name: 'SUPADMA', nip: ''},
  {no: 295, name: 'SUPRAN', nip: '19890201 202521 1 043'},
  {no: 296, name: 'SURAKHMAN', nip: '19840403 202521 1 033'},
  {no: 297, name: 'Drs. SUSKA DESWIYANTO', nip: '19691228 199203 1 002'},
  {no: 298, name: 'SUWITO', nip: '19730415 201410 1 001'},
  {no: 299, name: 'SYIVA REKA SYAHUDA EFENDI, S.Ak', nip: '19980203 202521 2 030'},
  {no: 300, name: 'TB ABDUL AZIZ, S.E', nip: '19830316 202521 1 035'},
  {no: 301, name: 'TB. ABDULATIF', nip: '19650630 199311 1 001'},
  {no: 302, name: 'TB. ACHMAD DAHLAN', nip: '19720911 200112 1 004'},
  {no: 303, name: 'TB. RIFKI ARIFIN, S.E', nip: '19890129 202521 1 027'},
  {no: 304, name: 'TEDDY HENDRA PRATAMA, S.STP., M.Si', nip: '19830705 200112 1 002'},
  {no: 305, name: 'THOYIB, S.Sos', nip: '19830701 200212 1 006'},
  {no: 306, name: 'TIO ADITHAMA NUGRAHA, A.Md', nip: '19900729 201503 1 001'},
  {no: 307, name: 'TRI NURTOPO, M.T', nip: '19660530 199003 1 003'},
  {no: 308, name: 'H. TUBAGUS AAN ANDRIAWAN, S.E., M.Si', nip: '19770703 200902 1 001'},
  {no: 309, name: 'TUBAGUS ABDYANTO MAULANA', nip: '19931030 202521 1 032'},
  {no: 310, name: 'TUBAGUS RAHMAYADI', nip: '19830509 202521 1 025'},
  {no: 311, name: 'TUBAGUS REFFI SHIDRATULMUNTAHA', nip: '19901121 202521 1 021'},
  {no: 312, name: 'TUBAGUS RESA MUHAMAD AZIS, S.Pd', nip: '19911017 202521 1 017'},
  {no: 313, name: 'TUBAGUS TEGUH ADITRIA, A.Md', nip: '19960223 202521 1 020'},
  {no: 314, name: 'TURMUDI, SE., M.Si', nip: '19780517 200003 1 001'},
  {no: 315, name: 'UBAEDI', nip: '19950218 202521 1 025'},
  {no: 316, name: 'UDIN SYAHRUDIN', nip: '19760420 202521 1 016'},
  {no: 317, name: 'UJANG AZIZ', nip: '19700110 202521 1 007'},
  {no: 318, name: 'UJANG SUKMAJAYA, SE., M.Si', nip: '19660114 199202 1 001'},
  {no: 319, name: 'ULUNG KHAERUDIN', nip: '19780909 202521 1 026'},
  {no: 320, name: 'UMU HABIBAH, S.Kom', nip: '19770302 200112 2 003'},
  {no: 321, name: 'URI PRABOWO', nip: ''},
  {no: 322, name: 'USEP HERDIANA, M.M', nip: '19710325 199312 1 004'},
  {no: 323, name: 'USEP SOFIULLOH ABDI', nip: '19850316 202521 1 029'},
  {no: 324, name: 'USLANI', nip: '19770420 202521 1 017'},
  {no: 325, name: 'UUH NASUHA', nip: '19760618 202521 1 008'},
  {no: 326, name: 'VERRY JUNANTA, SE, M.Si', nip: '19750616 200112 1 003'},
  {no: 327, name: 'WAHYUDIN', nip: ''},
  {no: 328, name: 'YAN REPELITAWAN', nip: ''},
  {no: 329, name: 'YANA APRIYANA', nip: '19800414 202521 1 024'},
  {no: 330, name: 'YANA RODIANA', nip: ''},
  {no: 331, name: 'YATNA SYAHDANIATA, S.IP', nip: '19790509 200701 1 003'},
  {no: 332, name: 'YAYAN SURYANA, S.E', nip: '19670613 200112 1 001'},
  {no: 333, name: 'YEFI MULYANA, A.Md', nip: '19861220 202521 1 039'},
  {no: 334, name: 'YOGI ARISTIANSYAH', nip: '19930410 202521 1 066'},
  {no: 335, name: 'YOSEP AHMAD AMBARI', nip: ''},
  {no: 336, name: 'YUDI HANDIKA, SE', nip: ''},
  {no: 337, name: 'YUDI WARDI, S.E', nip: '19860414 202521 1 026'},
  {no: 338, name: 'YULI SETIANINGSIH, S.E', nip: '19800715 202521 2 025'},
  {no: 339, name: 'YULIA NINGSIH, S.E', nip: '19920320 202521 2 034'},
  {no: 340, name: 'YULIUS ANWAR, ATD., M.T', nip: '19690411 199301 1 002'},
  {no: 341, name: 'YUSTINA ARI ANGGARA, S.E', nip: '19881225 202521 2 0033'},
  {no: 342, name: 'YUSUF KURNIA', nip: '19840509 202521 1 030'},
  {no: 343, name: 'YUYUN FARTINI, S.E', nip: '19930814 202521 2 041'},
  {no: 344, name: 'YUYUN SRI WAYHUNI, S.E', nip: '19800626 200212 2 004'},
  {no: 345, name: 'YUYUS JAYUSMAN, A.Md', nip: '19720122 200112 1 002'},
  {no: 346, name: 'ZUHA AMALIA HAYATI, S.E', nip: '19930907 202521 2 047'},
].sort((a, b) => a.no - b.no);

export function mergeDishubEmployees(
  extraEmployees: CustomDishubEmployee[] = [],
  orgOfficials: OrgOfficial[] = []
): DishubEmployeeRecord[] {
  const overrideByBaseId = new Map<string, CustomDishubEmployee>();
  const customAdditions: DishubEmployeeRecord[] = [];

  extraEmployees.forEach((emp) => {
    const baseId = (emp.sourceBaseId || '').trim();
    if (baseId) {
      overrideByBaseId.set(baseId, emp);
      return;
    }
    if (emp.isActive !== false && emp.name.trim().length >= 2) {
      customAdditions.push({
        no: DISHUB_BANTEN_EMPLOYEES.length + customAdditions.length + 1,
        employeeId: emp.id,
        name: emp.name.trim(),
        nip: emp.nip.trim(),
        rankOrGroup: emp.rankOrGroup?.trim() || undefined,
        jabatan: emp.positionTitle?.trim() || undefined,
        unit: emp.unit?.trim() || undefined,
        unitCode: emp.unitCode || undefined,
        agency: emp.agency?.trim() || 'Dinas Perhubungan Provinsi Banten',
        officialId: emp.officialId?.trim() || undefined,
        isCustom: true,
        customId: emp.id,
      });
    }
  });

  const resolvedStaticBase: DishubEmployeeRecord[] = [];
  for (const baseEmp of DISHUB_BANTEN_EMPLOYEES) {
    const deterministicId = getDeterministicBaseEmployeeId(baseEmp.no);
    const override = overrideByBaseId.get(deterministicId) || overrideByBaseId.get(baseEmp.employeeId || '');
    if (override) {
      if (override.isActive === false) {
        continue;
      }
      resolvedStaticBase.push({
        no: baseEmp.no,
        employeeId: override.id,
        sourceBaseId: deterministicId,
        name: override.name.trim() || baseEmp.name,
        nip: override.nip.trim(),
        rankOrGroup: override.rankOrGroup?.trim() || undefined,
        jabatan: override.positionTitle?.trim() || undefined,
        unit: override.unit?.trim() || undefined,
        unitCode: override.unitCode || undefined,
        agency: override.agency?.trim() || 'Dinas Perhubungan Provinsi Banten',
        officialId: override.officialId?.trim() || undefined,
        isCustom: true,
        customId: override.id,
      });
    } else {
      resolvedStaticBase.push({
        ...baseEmp,
        employeeId: deterministicId,
        sourceBaseId: deterministicId,
        agency: 'Dinas Perhubungan Provinsi Banten',
      });
    }
  }

  const structuralById = new Map<string, OrgOfficial>();
  const structuralByEmployeeId = new Map<string, OrgOfficial>();
  const structuralByNip = new Map<string, OrgOfficial>();
  const structuralByBase = new Map<string, OrgOfficial>();
  const remainingStructural = new Map<string, OrgOfficial>();

  orgOfficials.forEach((off) => {
    if (off.isActive !== false && off.name.trim().length >= 2) {
      remainingStructural.set(off.id, off);
      structuralById.set(off.id, off);
      if (off.employeeId?.trim()) {
        structuralByEmployeeId.set(off.employeeId.trim(), off);
      }
      const normNip = normalizeOfficialIdDigits(off.nip || '');
      if (isFullOfficialIdLength(normNip)) {
        structuralByNip.set(normNip, off);
      }
      structuralByBase.set(normalizePersonNameBase(off.name), off);
    }
  });

  const mergedBase = [...customAdditions, ...resolvedStaticBase].map((emp) => {
    const empNip = normalizeOfficialIdDigits(emp.nip || '');
    const matchedStruct =
      (emp.officialId ? structuralById.get(emp.officialId) : undefined) ||
      (emp.employeeId ? structuralByEmployeeId.get(emp.employeeId) : undefined) ||
      (emp.sourceBaseId ? structuralByEmployeeId.get(emp.sourceBaseId) : undefined) ||
      (isFullOfficialIdLength(empNip) ? structuralByNip.get(empNip) : undefined) ||
      structuralByBase.get(normalizePersonNameBase(emp.name));

    if (!matchedStruct) return emp;
    remainingStructural.delete(matchedStruct.id);
    return {
      ...emp,
      nip: matchedStruct.nip?.trim() || emp.nip,
      jabatan: matchedStruct.jabatan || emp.jabatan,
      unit: matchedStruct.unit || emp.unit,
      unitCode: matchedStruct.unitCode || emp.unitCode,
      officialId: matchedStruct.id,
    };
  });

  let extraNo = DISHUB_BANTEN_EMPLOYEES.length + customAdditions.length + 1;
  const structuralAdditions: DishubEmployeeRecord[] = [];
  remainingStructural.forEach((off) => {
    structuralAdditions.push({
      no: extraNo++,
      employeeId: off.employeeId?.trim() || off.id,
      name: off.name.trim(),
      nip: (off.nip || '').trim(),
      jabatan: off.jabatan,
      unit: off.unit,
      unitCode: off.unitCode,
      officialId: off.id,
      agency: 'Dinas Perhubungan Provinsi Banten',
    });
  });

  return [...structuralAdditions, ...mergedBase];
}

export function searchDishubEmployees(
  query: string,
  limit = 12,
  extraEmployees: CustomDishubEmployee[] = [],
  orgOfficials: OrgOfficial[] = []
): DishubEmployeeRecord[] {
  const allEmployees = mergeDishubEmployees(extraEmployees, orgOfficials);
  const q = query.trim().toLowerCase();
  const compactQ = normalizeOfficialIdDigits(q) || q.replace(/\s+/g, '');
  if (!q) {
    return allEmployees.slice(0, limit);
  }
  const startsWithMatches: DishubEmployeeRecord[] = [];
  const containsMatches: DishubEmployeeRecord[] = [];

  for (const emp of allEmployees) {
    const nameLower = emp.name.toLowerCase();
    const baseLower = normalizePersonNameBase(emp.name);
    const nipCompact = normalizeOfficialIdDigits(emp.nip);
    const jabatanLower = (emp.jabatan || '').toLowerCase();
    const unitLower = (emp.unit || '').toLowerCase();
    if (
      nameLower.startsWith(q) ||
      baseLower.startsWith(q) ||
      (compactQ && nipCompact.startsWith(compactQ))
    ) {
      startsWithMatches.push(emp);
    } else if (
      nameLower.includes(q) ||
      baseLower.includes(q) ||
      emp.nip.toLowerCase().includes(q) ||
      (compactQ && nipCompact.includes(compactQ)) ||
      jabatanLower.includes(q) ||
      unitLower.includes(q)
    ) {
      containsMatches.push(emp);
    }
    if (startsWithMatches.length >= limit && containsMatches.length >= limit) {
      break;
    }
  }

  return [...startsWithMatches, ...containsMatches].slice(0, limit);
}

export type EmploymentIdKind = 'PNS' | 'PPPK' | 'NON_ASN';

export interface OfficialIdInspection {
  /** Canonical primary key containing digits only (unified across NIP & NI PPPK). */
  normalizedId: string;
  /** Number of extracted digits. */
  digitLength: number;
  /** Separate reporting/display classification without splitting the primary key. */
  idKind: EmploymentIdKind;
  /** True when ID is exactly 18 digits. */
  isValid18: boolean;
  /** True when non-empty digits exist but length is < 18 (truncated) or > 18. */
  needsValidation: boolean;
  /** Human-readable note when needsValidation is true. */
  validationNote?: string;
}

/**
 * Canonical ID normalization helper for NIP (18 digits) and NI PPPK (18 digits).
 * Strips labels ("NIP.", "NI PPPK.", "NI P3K", "NRP"), spaces, dots, hyphens, and quotes,
 * returning digits only as a single unified primary key.
 */
export function normalizeOfficialIdDigits(raw?: string | null): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  const withoutLabels = text
    .replace(/\b(?:NI\.?\s*P(?:PPK|3K)|NIPPPK|NIP|NRP)\b\s*[.:/-]?\s*/gi, ' ')
    .replace(/['"`’‘“”]/g, '');
  return withoutLabels.replace(/\D/g, '');
}

export function isFullOfficialIdLength(normalizedDigits: string): boolean {
  return normalizedDigits.length >= 18;
}

/**
 * Inspects a raw NIP / NI PPPK string, producing both the unified digit-only primary key
 * and separate PNS/PPPK + 18-digit validation metadata.
 */
export function inspectOfficialEmployeeId(
  raw?: string | null,
  explicitHint?: 'PNS' | 'PPPK'
): OfficialIdInspection {
  const source = String(raw || '').trim();
  const normalizedId = normalizeOfficialIdDigits(source);
  const digitLength = normalizedId.length;

  const hasPppkLabel = /\b(?:ni\.?\s*p(?:ppk|3k)|nipppk|pppk)\b/i.test(source);
  const hasNipLabel = /\bnip\b/i.test(source) && !hasPppkLabel;
  const looksLikePppkNumber = /^\d{8}(?:20[1-9]\d)21\d{0,5}$/.test(normalizedId);

  let idKind: EmploymentIdKind = 'NON_ASN';
  if (digitLength > 0) {
    if (explicitHint === 'PPPK' || hasPppkLabel || looksLikePppkNumber) {
      idKind = 'PPPK';
    } else if (explicitHint === 'PNS' || hasNipLabel || digitLength >= 18) {
      idKind = 'PNS';
    } else if (digitLength >= 8) {
      idKind = 'PNS';
    }
  }

  const isValid18 = digitLength === 18;
  const needsValidation = digitLength > 0 && digitLength !== 18;
  let validationNote: string | undefined;
  if (digitLength > 0 && digitLength < 18) {
    validationNote = `Perlu validasi: nomor ID hanya ${digitLength} digit (< 18 digit / terpotong)`;
  } else if (digitLength > 18) {
    validationNote = `Perlu validasi: nomor ID ${digitLength} digit (melebihi 18 digit)`;
  }

  return {
    normalizedId,
    digitLength,
    idKind,
    isValid18,
    needsValidation,
    validationNote,
  };
}

export function normalizeNipString(nip?: string | null): string {
  return normalizeOfficialIdDigits(nip);
}

export function normalizePersonNameFull(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePersonNameBase(name: string): string {
  let clean = (name.split(',')[0] || name)
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let prev = '';
  while (clean !== prev) {
    prev = clean;
    clean = clean.replace(/^(prof|dr|drs|dra|drg|ir|h|hj|kh)\b\s*/i, '').trim();
  }

  prev = '';
  while (clean !== prev) {
    prev = clean;
    clean = clean
      .replace(
        /\s+(se|sh|st|sm|si|spd|spdi|skom|ssos|sap|sak|sip|smn|sstp|amd|mt|mm|msi|me|ma|mh|mpd|mtru|atd|llaj|sy|mak)\b$/i,
        ''
      )
      .trim();
  }

  return clean;
}

/**
 * Matches an officer's submitted Name AND complete (18-digit) NIP/NI PPPK against
 * DISHUB_BANTEN_EMPLOYEES plus any custom employees added by Admin in Firestore.
 * Truncated (< 18 digits) or unregistered IDs never auto-match and always require Admin review.
 */
export function matchDishubEmployeeByNameAndNip(
  nameInput: string,
  nipInput: string,
  extraEmployees: CustomDishubEmployee[] = [],
  orgOfficials: OrgOfficial[] = []
): DishubEmployeeRecord | null {
  const normalizedNip = normalizeOfficialIdDigits(nipInput);
  const normalizedNameFull = normalizePersonNameFull(nameInput);
  const normalizedNameBase = normalizePersonNameBase(nameInput);

  if (!isFullOfficialIdLength(normalizedNip) || normalizedNameBase.length < 2) {
    return null;
  }

  const allEmployees = mergeDishubEmployees(extraEmployees, orgOfficials);
  for (const emp of allEmployees) {
    const empNip = normalizeOfficialIdDigits(emp.nip);
    if (!isFullOfficialIdLength(empNip)) continue;
    if (empNip !== normalizedNip) continue;

    const empNameFull = normalizePersonNameFull(emp.name);
    const empNameBase = normalizePersonNameBase(emp.name);

    if (
      normalizedNameFull === empNameFull ||
      normalizedNameBase === empNameBase
    ) {
      return emp;
    }
  }

  return null;
}

/**
 * Matches a complete (18-digit) NIP/NI PPPK against DISHUB_BANTEN_EMPLOYEES
 * plus any custom employees added by Admin and structural officials.
 * Truncated (< 18 digits) or unregistered IDs never auto-match.
 */
export function matchDishubEmployeeByNip(
  nipInput: string,
  extraEmployees: CustomDishubEmployee[] = [],
  orgOfficials: OrgOfficial[] = []
): DishubEmployeeRecord | null {
  const normalizedNip = normalizeOfficialIdDigits(nipInput);
  if (!isFullOfficialIdLength(normalizedNip)) {
    return null;
  }
  const allEmployees = mergeDishubEmployees(extraEmployees, orgOfficials);
  for (const emp of allEmployees) {
    const empNip = normalizeOfficialIdDigits(emp.nip);
    if (isFullOfficialIdLength(empNip) && empNip === normalizedNip) {
      return emp;
    }
  }
  return null;
}

