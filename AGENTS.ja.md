# Hokkaido Snow Rush：エージェント向けガイド

[English](AGENTS.md) | **日本語** | [简体中文](AGENTS.zh-CN.md) | [繁體中文](AGENTS.zh-TW.md)

ブラウザで動く3Dスキーゲーム。React + TypeScript + Vite + Three.jsの `WebGPURenderer` で、WebGL2をフォールバックに使う。npm workspacesを使ったTurborepoで、`apps/web` がゲーム、`apps/server` がレースサーバー、`packages/sim` が両者の共有するルール。ひとり用のモードは決してサーバーを待たない。サーバーを使うのは、友達とのレース、オンラインランキング、連携アカウント。仕様の範囲は `docs/PRD.md`、見た目に関わるものを触る前には `docs/ART.md`、今の形になっている理由は `docs/adr/` を読む。

| 作業の対象 | あわせて読むもの |
|---|---|
| ゲーム、フロントエンド | `apps/web/AGENTS.md` |
| レースサーバー、データベース、プレイヤーが不正に使えるものすべて | `apps/server/AGENTS.md` |
| 両方同時（新しいメッセージ、保存する新しい項目） | 両方。ただし `packages/sim/src/wire.ts` を先に |

## コマンド
ルートで `npm test`、`npm run typecheck`、`npm run build` を実行すると、Turborepoがすべてのワークスペースを対象に動き、変更のない部分は省く。それ以外のコマンドと、このファイルおよび `docs/` に出てくる `src/`、`tests/`、`scripts/`、`tools/` のパスは、すべて `apps/web` からの相対。
- `npx vite --port <port> --strictPort`：開発サーバー。バックグラウンドで動かし、終わったらそのpidで止める。ポート5173は統合担当のもの。
- `npx tsc --noEmit`：型チェック（約1秒）。`npx vitest run`：テスト（約5秒、ファイルを並列に実行）。
- `npm run build`：型チェックと本番用バンドル。
- `npm run dev -w server`：ポート3000のレースサーバー。`npm test -w server`：そのテスト。どちらもBunが必要で、バージョンは `.bun-version` にある。
- `node scripts/shot.mjs --port <port> --out shots/x.png --loc hirafu --sec 8`：実際のGPUで撮る、毎回同じ結果になるスクリーンショット（約5秒）。フラグの一覧はファイルの先頭にある：`--cam yaw,pitch,dist,fov`、`--eval`、`--after`、`--menu`、`--ui`、`--mobile`、`--seed`。
- 複数枚撮るなら、`&` と `wait` で同時に2、3枚まで。それ以上は不可。マシンは16 GBの8コアM3で、ほかのエージェントと共用している。
- ベイクするアセットにはヘッドレスのBlenderを使う：`/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/<x>.py`。起動中のBlenderへのMCP接続は決して使わない。そのシーンはユーザーのもの。

## 構成
| パス | 内容 | 
|---|---|
| `packages/sim/src/` | ThreeもDOMも使わないゲーム本体：地形、ワールド生成、スキーヤーの物理、ラグドール、スコア、コースとその型。120 Hzの固定ステップ。`@snow/sim/<file>` としてインポートする。 |
| `packages/sim/src/wire.ts` | ゲームとサーバーの間のメッセージ。 |
| `apps/server/src/` | Elysia 2のレースサーバー。専用のガイドを参照。 |
| `supabase/migrations/` | データベース（SQL）。 |
| `src/net/` | 友達とのレース、オンラインランキング、アカウントのゲーム側。 |
| `api/` | Vercel関数1つ：訪問者の国。 |
| `src/contracts.ts` | シミュレーションの分も含む、すべての共有の型。統合担当のみ。 |
| `src/render/<area>/index.ts` | それぞれ `VisualFactory` を1つ持つ：snow、sky、forest、props、skier、fx。ほかに `camera.ts`、`post.ts`、`atmosphere.ts`。 |
| `src/game/engine.ts` | ループ、画面、モジュールの接続、テスト用フック `window.__game`。統合担当のみ。 |
| `src/state/` | `profile.ts`（localStorage）、`game.ts`（HUDのストア）。`src/config/` には装備、ガチャ、チャレンジがある。 |
| `src/audio/`、`src/ui/` | 録音した曲と効果音、ReactのUI。 |

## 破ると痛い目を見るルール
- 軸：+yが上、下りは **-z**、+xはスキーヤーの右、`s = -z` は斜面を下ったメートル数。`yaw` は+が右、`lean` も+が右。
- 地面の高さの唯一の基準は `terrain.height(x, z)`。2つ目の高さ関数は決して作らない。
- `packages/sim` はThree、React、DOMをインポートしてはならない。`tsconfig.json` がDOMを知らないので、うっかりしたミスのほとんどは型チェックで落ちる。
- フレームごとに変わるものは、決してReactのstateに通さない。HUDは `src/state/game.ts` を読み、そこには1秒に約12回書き込まれる。
- `update()` の中でメモリを確保しない：ベクトルを再利用し、オブジェクトをプールし、`InstancedMesh` を使う。`dispose()` ですべて解放する。モジュールは滑走のたびに作り直される。
- 一時停止中と写真モードでは、`ctx.dt` は0。`ctx.skier` は補間済みで、`ctx.sim.skier` は生の値。
- シェーダーは **TSLのみ**（`three/webgpu`、`three/tsl`）。`ShaderMaterial`、GLSL、`onBeforeCompile` はWebGPUでは動かない。記憶に頼らず、`node_modules/three/src/nodes` と `examples/jsm/tsl` にあるインストール済みのソースを読む。
- `ctx.atmos` はTSLのuniformノードを持つ：ノードマテリアルではそのまま使い、JSからは `.value` に書き込む。大気の霞は `scene.fogNode` から来て、すべてのマテリアルに届く。外すには `material.fog = false` とするか、自分で `applyAtmosphere` を呼ぶ。
- すべてが両方のバックエンドで動かなければならない：`shot.mjs` で確認し、`--webgl` を付けてもう一度確認する。コンピュートシェーダーにフォールバックがない場合は、CPUか頂点シェーダーの経路を残す。
- 斜面は果てしなく続き、原点の移動は決してしない（ADR 3）。頂点データはチャンクのグループからの相対位置で持ち、シェーダーのノイズに渡すワールド座標は必ず折り返す。
- 障害物とランドマークの位置は `sim.chunks` から来る。そこにあるものを正確に描く。当たり判定のない木を描くのも、当たり判定だけあって何も描かれていないのもバグ。
- 滑走に必ず必要なベイク済みモデルは `src/render/baked.ts` に列挙し、ゲームの開始前に取得する。決してコードに埋め込まない。更新のたびに、プレイヤーがダウンロードし直すことになる。
- `src/net/` を通したレースサーバーを除き、ほかのホストからは決して何も読み込まない。同梱するか、生成する。新しい依存パッケージは入れない。
- 性能の予算（M3、1280x720、高画質）：60 FPS、ドローコール250未満、影を含む三角形1.5 M未満。

## スタイル
わかりやすく短いコード。使わないオプションは入れない。コメントは理由を1行で書く。emダッシュはどこにも使わない。分岐のある新しいロジックには、小さなテストを1つ `tests/` に加える。

ドキュメントは英語、日本語、簡体字中国語、繁体字中国語（台湾の表現）で用意し、変更するときは4つとも直す。`docs/` では英語の下に続け、README、`CONTRIBUTING.md`、各 `AGENTS.md` では別ファイルにする。英語版を正とする。

## 並行作業
自分が担当するパスだけを編集する。作業は自分のワークツリーで行い（その中で `npm ci` を実行する。`node_modules` をリンクすると、別のチェックアウトの `@snow/sim` が入ってしまう）、コミットもそこで行う。他人の領域に必要なことがあれば、編集せずに報告する。
