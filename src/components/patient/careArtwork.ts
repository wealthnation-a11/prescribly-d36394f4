import connected from '@/assets/patient/connected-care.jpg.asset.json';
import patient from '@/assets/patient/patient-care.jpg.asset.json';
import women from '@/assets/patient/women-care.jpg.asset.json';
import delivery from '@/assets/patient/care-delivery.jpg.asset.json';
import medicine from '@/assets/patient/medicine-care.jpg.asset.json';
import testing from '@/assets/patient/testing-care.jpg.asset.json';
// Stable default rows stay editable, reorderable and removable in App Banners.
export const careArtwork: Record<string, string> = {
  'cafe0000-0000-4000-8000-000000000001': connected.url,
  'cafe0000-0000-4000-8000-000000000002': patient.url,
  'cafe0000-0000-4000-8000-000000000003': women.url,
  'cafe0000-0000-4000-8000-000000000004': delivery.url,
  'cafe0000-0000-4000-8000-000000000005': medicine.url,
  'cafe0000-0000-4000-8000-000000000006': testing.url,
};
