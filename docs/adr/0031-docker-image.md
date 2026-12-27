# ADR 31: One Docker image to play at home

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Decided 2026-12-27.

**Context.** Whoever wants to try the project on their own machine needs Node, Bun and two terminals. With Docker it should be one command.

**Decision.**
- **One image, one process.** The race server also hands out the built game (`site.ts`), only when `SITE` names its folder. Online nothing changes: the game stays on Vercel, the server on Render (ADR 18).
- **Same address for both.** The image is built with `VITE_SERVER=/`, so the game talks to the server it came from and never to our live one.
- **No database.** Visitors race as guests. Boards, friends and accounts need Supabase and are left out.
- **Published by a workflow of its own,** on GitHub Packages, after a release is out. CI does not know about it, so a broken image cannot stop a push or a deploy.
- **Intel and ARM.** The build runs on the machine's own processor and the last stage only copies files.

**Rejected.** Two containers with Compose: a second file and a second port for nothing. A separate web server in the image: Bun can hand out files itself. Building the image on every push: slower checks for something few people need each time.

**Cost.** A mistake in the Dockerfile shows only after a release. The Bun version stands in `.bun-version` and in the Dockerfile. Another port or another device needs `ORIGINS`, because the server still refuses pages it does not know.

---

<a id="ja"></a>

# ADR 31: 手元で遊ぶための1つのDockerイメージ

2026-12-27に決定。

**背景：** このプロジェクトを自分のマシンで試すには、NodeとBun、そして2つのターミナルが必要である。Dockerなら1つのコマンドで済むようにしたい。

**決定：**
- **1つのイメージ、1つのプロセス：** レースサーバーがビルド済みのゲームも配信する（`site.ts`）。`SITE` でフォルダーを指定したときだけ動く。オンラインでは何も変わらず、ゲームはVercel、サーバーはRenderのままである（ADR 18）。
- **どちらも同じアドレス：** イメージは `VITE_SERVER=/` でビルドする。ゲームは自分を配信したサーバーとだけ話し、本番のサーバーには接続しない。
- **データベースなし：** 訪れた人はゲストとして競走する。ランキング、フレンド、アカウントにはSupabaseが必要なので含めない。
- **専用のワークフローで公開：** リリースの公開後に、GitHub Packagesへ置く。CIとは切り離してあるので、イメージが壊れてもプッシュやデプロイは止まらない。
- **IntelとARM：** ビルドはそのマシン自身のプロセッサーで行い、最後の段階はファイルのコピーだけである。

**採用しなかった案：** Composeで2つのコンテナにする案は、ファイルとポートが増えるだけで利点がない。イメージに別のWebサーバーを入れる案は、Bun自身がファイルを配信できるので不要。プッシュのたびにイメージを作る案は、毎回必要な人が少ないのにチェックが遅くなる。

**代償：** Dockerfileの誤りは、リリース後に初めて分かる。Bunのバージョンは `.bun-version` とDockerfileの両方に書く。サーバーは知らないページを引き続き拒否するので、別のポートや別の端末では `ORIGINS` が必要である。

---

<a id="zh-cn"></a>

# ADR 31：用一个 Docker 镜像在自己的电脑上玩

决定于 2026-12-27。

**背景：** 想在自己的电脑上试用这个项目，需要 Node、Bun 和两个终端。有了 Docker，应该只需一条命令。

**决定：**
- **一个镜像，一个进程：** 比赛服务器同时提供构建好的游戏（`site.ts`），仅在 `SITE` 指明文件夹时启用。线上没有变化：游戏仍在 Vercel，服务器仍在 Render（ADR 18）。
- **两者使用同一地址：** 镜像以 `VITE_SERVER=/` 构建，游戏只与提供它的服务器通信，不会连接我们的线上服务器。
- **没有数据库：** 访客以游客身份比赛。排行榜、好友和账号需要 Supabase，因此不包含在内。
- **由独立的工作流发布：** 在版本发布之后放到 GitHub Packages。它与 CI 无关，镜像出错不会阻止推送或部署。
- **Intel 和 ARM：** 构建在机器自身的处理器上进行，最后一个阶段只复制文件。

**未采用：** 用 Compose 启动两个容器：多一个文件和一个端口，却没有好处。在镜像中另放一个网页服务器：Bun 自己就能提供文件。每次推送都构建镜像：检查会变慢，而很少有人每次都需要它。

**代价：** Dockerfile 中的错误要到发布之后才会发现。Bun 的版本同时写在 `.bun-version` 和 Dockerfile 中。服务器仍会拒绝不认识的页面，因此使用其他端口或其他设备时需要设置 `ORIGINS`。

---

<a id="zh-hant"></a>

# ADR 31：用一個 Docker 映像檔在自己的電腦上玩

決定於 2026-12-27。

**背景：** 想在自己的電腦上試用這個專案，需要 Node、Bun 和兩個終端機。有了 Docker，應該只需一條指令。

**決定：**
- **一個映像檔，一個程序：** 比賽伺服器同時提供建置好的遊戲（`site.ts`），只有在 `SITE` 指明資料夾時才啟用。線上沒有變化：遊戲仍在 Vercel，伺服器仍在 Render（ADR 18）。
- **兩者使用同一位址：** 映像檔以 `VITE_SERVER=/` 建置，遊戲只與提供它的伺服器通訊，不會連線到我們的線上伺服器。
- **沒有資料庫：** 訪客以遊客身分比賽。排行榜、好友和帳號需要 Supabase，因此不包含在內。
- **由獨立的工作流程發布：** 在版本發行之後放到 GitHub Packages。它與 CI 無關，映像檔出錯不會阻止推送或部署。
- **Intel 和 ARM：** 建置在機器自身的處理器上進行，最後一個階段只複製檔案。

**未採用：** 用 Compose 啟動兩個容器：多一個檔案和一個連接埠，卻沒有好處。在映像檔中另放一個網頁伺服器：Bun 自己就能提供檔案。每次推送都建置映像檔：檢查會變慢，而很少有人每次都需要它。

**代價：** Dockerfile 中的錯誤要到發行之後才會發現。Bun 的版本同時寫在 `.bun-version` 和 Dockerfile 中。伺服器仍會拒絕不認識的頁面，因此使用其他連接埠或其他裝置時需要設定 `ORIGINS`。
