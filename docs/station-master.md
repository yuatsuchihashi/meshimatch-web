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

## 実データ：N02-25 全国スナップショット

出典：国土交通省「[国土数値情報 鉄道データ（2025年度版）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)」（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）。MeshiMatch が駅レイヤーからデータを抽出・重複整理して加工。元データの基準日：2025-12-31。最新の運行状況や開業・廃止を保証しない。

```sh
curl -fL https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip -o /tmp/N02-25_GML.zip
unzip -p /tmp/N02-25_GML.zip N02-25_GML/UTF-8/N02-25_Station.geojson > /tmp/N02-25_Station.geojson
npm run station-master:import-n02 -- /tmp/N02-25_Station.geojson
npm run station-master:list -- 浅草
npm test
```

全国データは出発駅の選択肢の土台。店舗の対象地域とは独立した収録範囲。10,234 地物から 176 事業者・596 路線・9,516 駅ID・10,153 駅と路線の組み合わせ。元データの駅コードは重複除去後 10,154 件で、1つの駅・路線の組み合わせが複数コードに対応することがある。駅ID件数は物理的な駅施設数ではない。

事業者・駅名・データのグループで駅IDを決める。同名でも別事業者や別グループは自動結合しない（たとえば JR の東京駅と京葉線側が別グループになることがある）。この分け方は乗換可否を表さない。N02 の数値コードはスナップショットの参照用で、駅ナンバリングとは別。確認済みの既存4件の駅番号を維持し、ほかは不明のままにする。線形、出口座標、時刻表、運行状況は取り込まない。

取り込みは固定したファイルの SHA-256 を検証してローカル PostgreSQL 内で一括処理。同一版は再取り込みしない。次年度は新しい版として、名称変更・移転・廃止・同名の別グループやID継承の差分をレビューしてから切り替える。更新を自動化する時も、旧版と既存の内部 ID を書き換えない。DB テーブルの追加は Supabase 用の `026_station_master_n02.sql` にあり、リモート適用は未実施。
