# 貢獻指南

[English](CONTRIBUTING.md) | [日本語](CONTRIBUTING.ja.md) | [简体中文](CONTRIBUTING.zh-CN.md) | **繁體中文**

感謝你願意幫忙。討論、問題和拉取請求請使用英文或日文。

## 去哪裡
- **問題或想法：** [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions)。
- **錯誤：** 建立一個 [Issue](https://github.com/YourWisemaker/hokkaido-snow-rush/issues)，寫明雪場、瀏覽器和顯示卡。附上螢幕截圖會很有幫助。
- **小修正：** 直接送出拉取請求即可。
- **新功能、敵人、雪場或服裝：** 請先發起討論，以免做出來的東西不適合這款遊戲。

## 準備
需要 Node.js 24。執行比賽伺服器的測試還需要 [Bun](https://bun.sh) 1.4。

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

寫程式之前請先閱讀 [`AGENTS.zh-Hant.md`](AGENTS.zh-Hant.md)，裡面有專案的結構和容易踩雷的規則。`docs/PRD.md` 說明範圍，`docs/ART.md` 說明畫面風格，`docs/adr/` 記錄重大決策的原因（英文下方皆有中文譯文）。

## 拉取請求
1. 複刻（fork）儲存庫，並從 `main` 建立分支。
2. 每個拉取請求只做一件事，並盡量保持小巧。
3. 執行 `npm test` 和 `npm run build`。CI 也會執行這兩項，必須全部通過。
4. 如果改動影響畫面，請附上修改前後的圖片，並在 WebGPU 和 WebGL2 上都檢查一遍（在遊戲網址末尾加上 `?webgl` 即可使用 WebGL2）。
5. 新的遊戲規則需要加上測試。規則放在 `packages/sim/` 中，那裡不能匯入 Three.js、React 或 DOM。
6. 在說明中寫清楚改了什麼，以及為什麼。

維護者會進行審查，可能會請你修改，合併時會把提交壓縮為一個（squash）。如果不適合這款遊戲，拉取請求可能會被婉拒，但這不是對你工作的評價。

## 程式碼
- 簡單短小勝過花俏。不要加入用不到的選項。
- 未經事先詢問，不要新增相依套件。
- 不從其他主機載入任何內容：請打包進來，或用程式產生。
- 著色器只用 TSL。GLSL 無法在 WebGPU 上執行。
- 保持 60 FPS。不要在每一幀的迴圈中配置記憶體。
- 每件物品、每個挑戰和每則訊息都要有英文和日文名稱。

## 美術、聲音和文字
- 只提交你自己製作的內容，或授權條款允許在此使用的內容。請在 `docs/CREDITS.md` 中註明來源和授權條款。
- 不要使用其他遊戲、電影或品牌的角色、標誌、音樂或設計。
- 如果是用工具產生的，請在拉取請求中說明。
- 這款遊戲適合所有年齡層。Yuki 是一名青少年，畫她時必須衣著整齊、形象親切。
- 請尊重愛努文化和日本民間傳說，加入之前先查證事實。
- 不加入真實貨幣、廣告或追蹤。

## 友善待人
討論作品，不要針對個人。不接受騷擾、侮辱和歧視，維護者可以因此刪除留言或封鎖帳號。

## 授權條款
你貢獻的內容將以本專案的 [MIT 授權條款](LICENSE)（[中文參考譯文](docs/LICENSE.zh-Hant.md)）發布。
