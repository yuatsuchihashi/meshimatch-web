# 駅マスター（ローカル）

店舗台帳やアンケートとは独立した駅マスター。Mac mini では組み込みの PostgreSQL（PGlite）で確認する。ネットワーク接続や Supabase の認証情報は不要。アプリはまだこのデータを参照しない。

## セットアップ

```sh
npm ci
npm run station-master:setup
npm run station-master:list
npm test
```

`setup` は `.localdb/station-master-pg` に DB を作り、Supabase 用と同じ DDL（`supabase/025_station_master.sql`）を適用してサンプルを登録する。データは再起動後も残り、同じセットアップを再実行しても重複しない。既存レコードの変更・削除は行わない。ローカルの DB 本体は Git 管理しない。Supabase への適用は行っていない。

## データの分け方

- `transit_operators`：事業者。
- `transit_lines`：事業者と路線。
- `transit_stations`：事業者ごとの駅、アプリ内で固定の駅 ID。駅名は一意とせず、同名の東京メトロ浅草と都営浅草を分ける。駅コードを内部 ID として使わない。
- `transit_station_lines`：駅と路線の対応。駅番号はここに置く。同じ駅に異なる路線を追加できる。同名や同一事業者というだけで改札・徒歩経路・乗り換えを判定しない。駅番号の根拠と確認日もここに保存。

初期確認用に [東京メトロ銀座線](https://www.tokyometro.jp/station/line_ginza/index.html) の上野 G16・浅草 G19、[都営浅草線](https://www.kotsu.metro.tokyo.jp/subway/asakusa/index.html) の蔵前 A17・浅草 A18 のみ。公式路線一覧から確認したサンプルで、各駅の路線を網羅していない。全駅データを追加する場合は、収録範囲・提供元の利用条件・更新方法を先に決める。

この段階では、時刻表・検索API・徒歩・駅間の乗換判定・店舗との関連・UIは対象外。Supabase のクライアント読み取りは RLS で閉じたままにし、必要になった時点で限定的に開く。
