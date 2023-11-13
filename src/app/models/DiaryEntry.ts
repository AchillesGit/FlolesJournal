export interface DiaryEntry {
  id?: string;
  title: string;
  date: Date;
  images: string[];
  text: string;
  modifiedBy: string;
  modifiedAt: string;
}
