import { useAuth } from '../contexts/AuthContext';

// 現在ログイン中スタッフの salon_id を返す小さなフック。
// staff レコードが未ロードの間は null を返すので、呼び出し側でローディング表示する。
export function useSalonId(): string | null {
  const { staff } = useAuth();
  return staff?.salon_id ?? null;
}
