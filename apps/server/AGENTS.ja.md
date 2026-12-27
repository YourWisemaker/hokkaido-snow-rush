# レースサーバー：エージェント向けガイド

[English](AGENTS.md) | **日本語** | [简体中文](AGENTS.zh-CN.md) | [繁體中文](AGENTS.zh-Hant.md)

Hokkaido Snow Rushのバックエンド。Bunで動くElysia 2、プロセスは1つ、ルームはメモリ上、結果とプレイヤーはSupabase。ルートの `AGENTS.md` も適用される。流れの図は `docs/adr/` にある：`0019` 友達とのレース、`0020` アカウント、`0025` マッチング、`0026` オンライン状況、`0027` チャット。

## コマンド
ルートで実行する。Bunのバージョンは `.bun-version` にある。
- `npm run dev -w server`：ポート3000で動く。5173のゲーム用開発サーバーは、自動でここに接続する。別のポートを使うときは、`ORIGINS=http://localhost:<port>` を付けて起動する。
- `npm test -w server`（約4秒。レース1つは実時間で動く）、`npm run typecheck -w server`。

## 構成
| パス | 内容 |
|---|---|
| `src/room.ts` | 1つのレース：ロビー、読み込み、レース中。ネットワークも実際の時計も使わないので、テストから動かせる。 |
| `src/app.ts` | ルート、コード、上限、だれが接続できるか。レースのルールは置かない。 |
| `src/players.ts` | オンラインランキング、保存した進行状況、引き継ぎコード、Google連携。 |
| `src/chat.ts` | 世界と地域のチャット、通報、招待。連携プレイヤー専用。メッセージは、だれかに届く前に保存する。 |
| `src/words.ts` | チャットのメッセージに書いてよい内容。 |
| `src/flood.ts` | 1つのアドレスと1つの接続が、どれだけ要求してよいか。 |
| `src/google.ts` | このゲームへのログインにGoogleが署名したことを確認する。 |
| `src/db.ts` | データベース関数を呼び、トークンからアカウントを探す。 |
| `src/save.ts` | 終わったレースを `fetch` でSupabaseに送る。 |
| `src/index.ts` | 環境変数を読んで起動する。ほかのファイルは環境変数を読まない。 |
| `packages/sim/src/wire.ts` | ゲームとサーバーの間のすべてのメッセージ。両側を一緒に変える。 |
| `supabase/migrations/` | データベース（SQL）。 |
| `supabase/items.sql` | `items` テーブルに入れるゲームのアイテム。`gear.ts` から作る。 |

## ここに置くもの
シード値、スタートの合図、タイム、順位、保存、そしてプレイヤーが不正に使えるものすべて。描画、入力、物理はブラウザに残す。往復の通信には60 msかかり、1フレームは16 msしかない。

## 破ると痛い目を見るルール
- Elysiaはリリース候補に固定している。公式サイトの一部はバージョン1の説明なので、`node_modules/elysia/dist` の型を読む。
- `beforeHandle` はWebSocketのメッセージごとに毎回動き、`upgrade` は一度だけ動く。訪問者の確認は `upgrade` に、ルームの確認は `open` に、クローズコード付きで置く。
- ゲームとサーバーは別々にデプロイするので、数分間は古い側と新しい側が通信する。メッセージや省略可能な項目は追加し、すでにあるものは変えない。
- 何もデータベースを待ってはならない。`SUPABASE_URL` と `SUPABASE_SECRET_KEY` がなければ、サーバーはレースだけを動かし、何も保存しない。
- 秘密鍵はRenderの環境変数に置き、ローカルでの作業ではgitが無視する `apps/server/.env` に置く。新しい設定は、値を書かずに `.env.example` にも加える。リポジトリ、ブラウザ、ログ、チャットには決して入れない。鍵は `Authorization` ではなく `apikey` ヘッダーに入れる。
- 新しいテーブルはすべて、行レベルセキュリティを有効にし、`anon` と `authenticated` には権限を与えず、`service_role` には明示的に与える。
- Renderのプロキシはクローズコードを渡さず、ブラウザからは20秒後に接続が切れたようにしか見えない。プレイヤーに必ず伝えることは、先にメッセージとして送る。
- プロキシはプレイヤーの退出も10秒遅れで伝えるので、ゲームは先に `bye` を送る。
- プレイヤーが書いた文字列はすべて、ほかの人の目に触れる前に `clean()` を通す。
- マッチは `match` を持つ `Room`：ホストはおらず、コードでは入れず、レースは1回だけ。席の `home` はパーティーのルームで、`app.ts` の `done` が全員をそこへ戻す。理由：`docs/adr/0025-matchmaking-and-parties.md`。
- 勝ち、負け、EXPを書くのは `race_ranked` だけ。ビットコインを書くのは、これと、カジュアルのレースの後の `race_paid` だけ。`players.save` のセーブデータはブラウザから来るもので、何の証明にもならない。
- IPアドレスは `players.register_ip` と `ip_ban_list` にだけ入れ、ほかには置かず、決してログにも残さない。`flood.ts` はメモリ上でアドレスごとに数え、忘れる。アドレスは `address()` から取る。`x-forwarded-for` は偽造できる。
- UIDを指定してだれかを利用禁止にするには、SQLエディターで `insert into ip_ban_list (ip, reason) select register_ip, 'why' from players where uid = 123456789;` を実行する。解除するには、その行を削除する。同じ携帯電話網のスマートフォンは同じアドレスを共有していることが多いので、先にほかにだれが使っているかを見る：`select uid, name from players where register_ip = (select register_ip from players where uid = 123456789);`
- トークン、引き継ぎコード、Googleのアカウント番号は、ハッシュの形でだけデータベースに届く。
- 新しいSQLは `supabase/migrations/` の新しいファイルにする：ローカルのPostgresで試し、それを必要とするサーバーをデプロイする前に、SQLエディターで実行する。PostgRESTは、引数の名前で関数を照合する。
- アイテムを追加、変更したとき：`apps/web` で `npx vitest run tests/items.test.ts -u` を実行すると `supabase/items.sql` が書き直されるので、そのファイルをSQLエディターで実行する。だれが何を持っているかは `select * from owned_items` で分かる。
- Elysia 2では、スキーマがハンドラーより先に来る：`.get(path, schema, handler)`。
- クライアントが送るものはすべてルートのスキーマで検証し、文字列には最大長、数値には範囲を設ける。
- 新しいWebSocketのルートでは、`/play` や `/chat` と同じように、`flood.ts` の `lines()` で接続とメッセージを数える。この上限にした理由：`docs/adr/0028-security.md`。
- ルームがメモリにあるため、インスタンスは1つだけ。それで足りなくなったときにすることと、キューがない理由：`docs/adr/0022-scaling-plan.md`。デプロイすると、進行中のレースは終わる。
- `render.yaml` はサービスの設定を記述しているが、稼働中のものは手作業で作った。変更はダッシュボードでも繰り返す。
