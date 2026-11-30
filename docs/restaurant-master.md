# 店舗DBの土台（ローカル）

既存 `restaurants` のID・店名・住所・座標・ジャンル・写真・価格帯はそのまま使う。追加マイグレーションは `supabase/027_restaurant_visit_facts.sql`。本番に適用せず、Mac mini の隔離された PostgreSQL（PGlite）でのみ実行した。

| 箱 | 保存場所 |
| --- | --- |
| 店舗 | 既存の `restaurants` ＋ `visit_mode`（カフェ／食事／両方、未確認は NULL） |
| 利用条件 | 曜日・特定日の時間帯と食事／飲み物のラストオーダー、価格帯、料金と必須注文、総席数と一緒に座れる最大人数 |
| 使い心地 | 事実ごとの可／不可、該当行なしは未確認 |
| 駅との接続 | 店舗ID ↔ 駅ID、出口と徒歩の目安。複数駅可 |
| 出典と推薦 | 項目の根拠は `restaurant_fact_evidence`。既存 `restaurant_sources` は推薦やお気に入りで、事実の根拠として扱わない |

席は `total_seats` と `max_party_together` を別々に保存する。後者は明示的に確認した最大で、4人席が存在するだけでは登録しない。予約のみ／飛び込みの適用範囲が違えば別記録。空席ではない。席種は `has_counter_seating`、`has_table_seating`、`has_private_room`、`has_terrace_seating` のような個別項目。子連れは `children_welcome`（明記があるとき）、`stroller_admitted`、`high_chair_available`、`kids_menu_available` を独立させる。静かさ・話しやすさ・長居・Wi-Fi も同様。必須料金に不明があればゼロ扱いしない。価格帯だけで必須予算の達成は確定できない。

営業時間は日曜＝0、Asia/Tokyoの現地時刻を0時起点の分で持ち、翌日分は1440を加える。日付指定を週次より優先するのは利用側で実装するルール。新しい時刻データからの自動評価はまだなく、旧営業時間や画面に影響しない。情報の適用日・条件・鮮度・矛盾を確認して初めて条件判定に渡す。

`visit-eligibility.ts` は試験用の純粋な判定：必須に不一致があれば除外、未確認だけなら要確認、すべて確認済みで一致ならメイン。希望の未確認や不一致は除外せず、確認済み一致だけを返す。同席人数や子連れ設備は推薦文・総席数・別設備から推測しない。アレルギーの安全性や空席を保証しない。推薦画面への接続は未実装。

```sh
npm run restaurant-master:setup
npm run restaurant-master:list
npm test
```

`.localdb/restaurant-master-pg` は既存アプリや全国駅DBとは別。開発用の既存スキーマを流す前に空DBを確認し、再実行時はスキップ。駅との外部キー検証用に駅マスターの初期4駅のみをローカル同梱。候補店は既存パイロットの2店。日曜の営業時間と確認済み料金のみで、席・子連れ・徒歩時間など未確認の項目は補完しない。新規テーブルは RLS を有効にし、クライアント読み取りポリシーは未設定。
