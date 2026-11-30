# 集合するお店を決める（ローカル試用版）

ホームから「集合するお店を決める」を開く。2〜8人の出発駅、各自の必須希望、集合時刻を入力し、候補を比較して、1店を選んで Google マップを開く。予約はしない。既存の即時モード・固定レビューは変更しない。

対象は 2026-12-05（土）16:00–19:00 JST、6つの出発駅・路線の組み合わせ、上野・浅草・蔵前の3店舗。出発地点は駅ホーム。入力しない場合は例を手動で読み込める。公開やデータベースへの書き込みは行わない。他の端末との回答共有、日付・地域の拡張、最新時刻表・運行情報、好みや価格の細分化は対象外。

- 都営大江戸線：E08/E09/E10/E11/E12 の必要方向のみ。2025年3月15日改正の土曜・休日発車表、15〜18時台。駅間の乗車は [都営交通ガイド2026](https://www.kotsu.metro.tokyo.jp/toei-guide/guide2026.pdf) の停車駅・所要時間図から目安を置く（方向別実測ではない）。
- 都営浅草線：A17→A18、[蔵前 土曜・休日時刻表](https://www.kotsu.metro.tokyo.jp/subway/timetable/asakusa/A17NH.html) の2026年11月21日改正、15〜18時台。発車表に出ない通過列車は候補に入れない。2分は区間の目安（秒単位の到着は扱わない）。
- [蔵前の駅案内](https://www.kotsu.metro.tokyo.jp/subway/stations/kuramae.html) を参照し、E11 と A17 は別ホーム。地上乗り換えを仮8分、到着ホームから出口を仮3分とする。どちらも公式の保証値ではない。出口→店の徒歩は [都営の店案内](https://www.kotsu.metro.tokyo.jp/pickup_information/magazine/fureai/web/thema/2026-02/) と店舗公式。出発可能な最後の候補を計算し、前倒しで着く場合の余り時間は純粋な移動時間に足さない。比較はモデル化したルートだけで最短を保証しない。
- 通常営業時間外・必須条件に不一致の店は「条件に合わない」。営業時間・注文可否・席などが未確認なら「要確認」。空席は一切判定しない。「要確認」の店は項目ごとに本人が確認した場合のみ選べる。既知の不一致は上書き不可。画面の変更は店舗DB、空席、予約に反映しない。

ローカル確認用：既存プロセスのポート3000・4321はそのまま。試用版はポート4325・ループバックで起動する。

```sh
export MESHIMATCH_LOCAL_MODE=1 NEXT_PUBLIC_MESHIMATCH_LOCAL_MODE=1 GOOGLE_PLACES_LIVE=0
export NEXT_DIST_DIR=.next-confirm-final MESHIMATCH_LOCALDB_PATH="$PWD/.localdb/overnight-app/db.json"
npm run build
npm run start -- --hostname 127.0.0.1 --port 4325
```
