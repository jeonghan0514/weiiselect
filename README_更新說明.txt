微物所 weii select｜新版更新說明
=================================

【資料保留】
原 Firebase 專案 weiiselect、Realtime Database 的 products 路徑、原紀錄 ID、欄位和原計價公式均保留。
網頁載入時不會搬移、覆蓋或重算既有紀錄。三位成員登入同一個 Firebase 專案後共用原帳本。
只有你們主動新增、修改或刪除時才會寫入資料庫。

【正式上線前】
1. GitHub：保留原本的 index.html（可透過 commit history 回復），以及 logo.jpg 等原本檔案。
2. Firebase Console → Realtime Database → Data：選擇匯出 JSON，保存完整備份。
3. Firebase Console → Realtime Database → Rules：複製原有規則，保存一份。
4. 解壓縮此次 ZIP，將 index.html、styles.css、app.js、manifest.json 四個檔案上傳至原本 GitHub Pages 網站根目錄。不要把整個 ZIP 拖入，也不要刪除原有 logo.jpg。
5. 等待 GitHub Pages 更新後，打開原網址並重新整理。以原有帳號確認歷史資料、採購筆數、統計及對帳是否正確，不必新增測試紀錄。
6. 如果網頁仍是舊版，請強制重新整理，或刪除舊版手機主畫面捷徑再從 Safari 網頁加入。是否符合所有瀏覽器的 PWA 安裝條件，仍取決於原始 logo.jpg 規格及瀏覽器支援。

【三個管理員帳號】
本版保留原本 Firebase Email/Password 登入機制，支援密碼重設，不開放訪客註冊。帳號與採購資料是分開的。
- 原有帳號直接登入，不必重辦。
- 如果目前只有一個帳號，請前往同一個 Firebase 專案 → Authentication → Users → Add user，為另外兩位成員建立各自的真實電子郵件及暫時密碼。請各自用忘記密碼功能設定自己的密碼。
- 如果原本已有三個帳號，不必重複建立。
- 三位成員可各自登入，但都讀寫相同 products 路徑，並非個人獨立帳本。
- 忘記密碼僅適用於可收信的真實電子郵件帳號。
- 代墊人選單仍保留原本的一修、大緯，也允許手動輸入其他代墊人；帳號不會自動成為代墊人。

【資料庫權限：重要】
前端沒有註冊按鈕，不等於資料庫已限制三人。建議由 Firebase 管理員確認既有安全規則，
確保 products 僅對三個受信任的 Firebase Authentication UID 開放；不能只使用 auth != null，
因為任何意外建立的其他帳號也可能通過這種規則。
請先備份規則，並確認現有規則沒有更高層的廣泛 read/write 權限（父層的允許規則無法在子層撤銷）。
如果此資料庫只使用 products 路徑，可由管理員在 Firebase Rules 編輯器參考下列範例，
將三個 UID_PLACEHOLDER 替換成 Authentication → Users 列出的實際 UID，再測試與發布。
如果資料庫還有其他功能或路徑，請勿直接覆蓋規則；需整合到原有規則中。

{
  "rules": {
    "products": {
      ".read": "auth != null && (auth.uid === 'UID_1_PLACEHOLDER' || auth.uid === 'UID_2_PLACEHOLDER' || auth.uid === 'UID_3_PLACEHOLDER')",
      ".write": "auth != null && (auth.uid === 'UID_1_PLACEHOLDER' || auth.uid === 'UID_2_PLACEHOLDER' || auth.uid === 'UID_3_PLACEHOLDER')"
    }
  }
}
這是規則範例，不會被網站自動套用。不要直接使用未替換的範例。若不確定目前的 Firebase 規則，請先保留原規則並確認後再變更。

【新功能】
總覽、手機底部導覽、電腦側邊欄、商品／買家搜尋、資料備份下載、密碼重設。
活動顯示名稱可在設定調整，僅儲存在目前裝置；不改動 Firebase 資料結構。
對帳圖片沿用原本紅黃版型，保留分類及金額計算。

【驗證範圍】
開發時使用本地模擬帳號及假資料測試三帳號共用路徑、登入登出、既有計價方式、新增修改刪除及權限錯誤防護。
未登入真實 Firebase、未建立帳號或更改權限，也未修改正式站點。瀏覽器渲染尚未完整驗證，發布前請用實際桌面與手機確認。
