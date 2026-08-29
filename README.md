# サロン管理アプリ

ネイリスト・美容師向けの **顧客管理（カルテ）・予約・会計** を中心に、
**会員ランク／ポイント・回数券・クーポン・薬剤消耗品の在庫管理・経費の簡易帳簿・
次回来店提案・SNS投稿の下書き管理** までをまとめたモバイルアプリです。

- モバイル: **React Native (Expo) + TypeScript + Expo Router**
- バックエンド: **Supabase**（Postgres + Auth + Storage）

## 主な機能

| カテゴリ | 内容 |
| --- | --- |
| 予約管理 | 予約一覧・新規予約作成・ステータス管理（完了/キャンセル/無断キャンセル） |
| 顧客管理（カルテ） | 顧客情報、アレルギー・注意事項、施術履歴、Before/After写真 |
| 次回来店提案 | メニューごとの推奨来店サイクルと最終施術日から次回来店の目安を自動計算 |
| 会員ランク・ポイント | ランク管理、売上に応じたポイント自動付与・利用 |
| 回数券 | プラン管理、購入登録、会計時の回数消化 |
| クーポン | コード発行、割引率/金額、有効期限・利用上限 |
| 会計（POS） | メニュー・商品の会計、クーポン適用、ポイント利用、回数券消化、支払方法記録 |
| 在庫管理 | 薬剤・消耗品の在庫、使用量記録（カラー剤の使用量など）、入荷・棚卸、発注アラート |
| 経費管理・簡易帳簿 | 経費記録、カテゴリ管理、freee/マネーフォワード向けCSVエクスポート |
| SNS投稿管理 | 投稿下書き・予約日時の管理（実際の自動投稿は別途API連携が必要、下記参照） |

## セットアップ

### 1. 必要なもの

- Node.js 20以上
- Expo Go アプリ（実機での動作確認用）または Android/iOS シミュレータ
- Supabaseプロジェクト（[supabase.com](https://supabase.com) で作成、無料枠でOK）

### 2. 依存関係のインストール

```bash
npm install
```

### 3. Supabaseのセットアップ

1. Supabaseプロジェクトを作成
2. SQL Editorで `supabase/migrations/0001_init.sql` → `supabase/migrations/0002_create_sale_function.sql` の順に実行
   （テーブル・RLSポリシー・会計処理用のRPC関数が作成されます）
3. Storage で `treatment-photos` バケットを作成し、Public read を許可
   （施術写真・SNS投稿画像の保存先。RLSで書き込みは自店舗スタッフのみに制限したい場合は
   バケットポリシーを別途設定してください）
4. Authentication でスタッフ用のユーザーを作成（メール/パスワード）
5. SQL Editorで店舗とスタッフのレコードを作成（`<user_id>` は作成したAuthユーザーのUUID）

   ```sql
   insert into salons (id, name) values ('00000000-0000-0000-0000-000000000001', 'サンプルサロン');

   insert into staff (salon_id, user_id, name, role, email)
   values ('00000000-0000-0000-0000-000000000001', '<user_id>', 'オーナー', 'owner', 'owner@example.com');
   ```

   以降、スタッフを追加する場合はアプリの設定画面からではなく、同様にSupabase側でAuthユーザー作成 →
   `staff` テーブルへの追加を行ってください（スタッフ招待UIは今後の拡張予定）。

### 4. 環境変数

```bash
cp .env.example .env
```

`.env` を開き、SupabaseプロジェクトのURLとanonキー（Project Settings > API）を設定してください。

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

### 5. 起動

```bash
npm run start
```

表示されるQRコードをExpo Goで読み取るか、`npm run android` / `npm run ios` でシミュレータ起動できます。

## ディレクトリ構成

```
app/                  画面（Expo Router によるファイルベースルーティング）
  (tabs)/             タブ画面（予約・顧客・会計・在庫・経費・設定）
  reservation/         予約の新規作成・詳細
  customer/             顧客の新規作成・詳細（カルテ）
  treatment/            施術記録の追加
  accounting/           会計（POS）
  inventory/            在庫の新規作成・詳細
  expenses/             経費の新規作成
  settings/              メニュー/ランク/回数券/クーポン/経費カテゴリ/SNS下書きの管理
src/
  components/          共通UIコンポーネント（顧客検索、選択モーダル等）
  contexts/            認証コンテキスト
  features/            画面をまたがないドメインロジック（次回来店提案の計算など）
  lib/                 Supabaseクライアント、テーマ、CSV出力、画像アップロード等
  types/               DBスキーマに対応する型定義
supabase/
  migrations/          Supabaseに適用するSQL（スキーマ・RLS・RPC関数）
```

## データモデルのポイント

- 全テーブルに `salon_id` を持たせ、Row Level Securityで「自分が所属する店舗のデータのみ」
  アクセスできるようにしています（`staff.user_id = auth.uid()` を起点に判定）。複数店舗展開にも
  そのまま対応できる設計です。
- 会計確定（売上・明細・ポイント増減・回数券消化・クーポン利用カウント）は
  `create_sale` というPostgres関数（RPC）でまとめて実行し、途中失敗による
  データ不整合を防いでいます（`supabase/migrations/0002_create_sale_function.sql`）。
- ポイント付与率は `src/lib/constants.ts` の `POINT_EARN_RATE` で固定値（5%）として
  持っています。店舗ごとに可変にしたい場合は `salons` テーブルにカラムを追加してください。

## 経費管理と会計ソフト連携について

`経費` タブから月次の経費をCSVエクスポートできます（`取引日, 勘定科目, 金額, 取引先, 摘要` の
4〜5列構成）。freee・マネーフォワード クラウド確定申告のCSVインポート機能を想定した形式ですが、
実際の項目名・エンコーディング（Shift_JIS等）はサービス・契約プランによって異なるため、
利用前に各サービスのインポート仕様に合わせて調整してください。よりシームレスな連携をしたい場合は
freee API / マネーフォワード API を使ったOAuth連携の実装が必要です（未実装、今後の拡張候補）。

## SNS自動投稿について

`設定 > SNS投稿の下書き` では投稿内容・画像・投稿予定日時の管理ができますが、
Instagram/LINE公式アカウント等への **実際の自動投稿は行っていません**。理由は、
各SNSごとに以下のような外部API連携・認証情報の設定が別途必要なためです。

- Instagram: Instagram Graph API（Facebookビジネスアカウント連携、長期アクセストークン管理）
- LINE公式アカウント: LINE Messaging API（チャネルアクセストークン）
- X (Twitter): X API（有料プラン、OAuth2）

これらのAPIキーを取得後、Supabase Edge Functions等でスケジューラー（例: `sns_posts` の
`status = 'scheduled'` かつ `scheduled_at` が過去のレコードを定期的に投稿するバッチ処理）を
実装することで自動投稿化できます。

## 今後の拡張案

- スタッフ招待・権限管理のアプリ内UI化
- 予約のカレンダー表示（`react-native-calendars` は導入済み、月間ビューは未実装）
- 会員ランクの自動昇格ロジック（ポイント数に応じた自動更新）
- 回数券購入を会計（売上）記録と連携し、売上として計上
- freee / マネーフォワード APIとのOAuth連携
- SNS自動投稿のバッチ処理（Supabase Edge Functions）
- プッシュ通知によるリマインダー（予約前日通知、次回来店提案の通知）
