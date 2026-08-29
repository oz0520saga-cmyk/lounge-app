import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// freee / マネーフォワード クラウド確定申告 は「取引日・借方勘定科目・金額・摘要」形式の
// CSVインポートに対応しているため、経費データをその形式でエクスポートする。
// 実際の科目コードや列順は利用サービス側のテンプレートに合わせて調整が必要。
export interface ExpenseCsvRow {
  date: string; // YYYY-MM-DD
  category: string;
  amount: number;
  vendor: string;
  memo: string;
}

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildExpenseCsv(rows: ExpenseCsvRow[]): string {
  const header = ['取引日', '勘定科目', '金額', '取引先', '摘要'];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [row.date, row.category, String(row.amount), row.vendor, row.memo]
        .map(escapeCsvField)
        .join(',')
    );
  }
  // freee/MFがShift_JISを期待する場合はエクスポート後にエンコード変換が必要になることがある。
  return lines.join('\n');
}

export async function exportAndShareCsv(csv: string, filename: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: filename });
  }
}
