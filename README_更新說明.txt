微物所 weii select｜5.1 帳號註冊與核准版

【本版功能】
完整保留 5.0 的活動分帳、買家對帳圖片與銀行匯款資訊、分次收款及成本統計。
新增電子郵件註冊、登入、忘記密碼、等待管理員核准頁面。
新註冊帳號登入後會顯示自己的 UID，可複製給微物所管理員。未經核准時，前端不會載入任何採購或匯款資料。
資料庫安全規則也要同步調整，才能在伺服器端拒絕未核准帳號。
帳號只以真正可收信的電子郵件註冊，每位成員使用自己的密碼。註冊密碼需至少 8 個字元。

【必須先做 Firebase 設定，再更新網站】
重要：目前原本規則為根節點 auth != null，因此任何登入此 Firebase 專案的帳號都有讀寫資料權限。
絕對不要在這個舊規則仍然生效時開放註冊或輸入真實收款帳號。

步驟 1：備份
在 Firebase Console → Realtime Database → Data 由根節點匯出 JSON，並複製目前 Rules 保存備份。
不要刪除或匯入覆蓋原始資料。

步驟 2：保留原有共用帳號的臨時權限
- 到 Authentication → Users 查詢目前公用帳號的 User UID（不是電子郵件，不是密碼）。
- 在 Realtime Database → Data 新增根節點子路徑 weiiAccess。
- 在 weiiAccess 下面新增一個 key，名稱為原公用帳號完整 UID，值設為 Boolean（布林值） true。
  結構應類似：
  weiiAccess
      原公用帳號UID: true
  注意必須是布林值 true，不是字串 "true"。原本 products 與 weiiManagement 等節點要原樣保留。
- 如果沒有 weiiAccess 或不確定怎麼建立，可先截圖 Data 頁求助。不要用匯入 JSON 覆蓋資料庫根節點。

步驟 3：發布安全規則
- 打開本包的 firebase-rules-approval.json，用文字編輯器複製整份內容。
- 前往 Firebase → Realtime Database → Rules。
- 在確認現有資料庫只有微物所的 products、weiiManagement 與新增的 weiiAccess 之後，貼上規則並發布。
- 如果有其他業務資料路徑，先詢問如何整合；不要直接覆蓋既有使用中的權限規則。
- 規則的根節點預設拒絕，只有 weiiAccess/自己的UID 可供本人讀取，客端都無法寫入核准清單。
- 只有 weiiAccess/<UID> 是布林值 true 才能讀寫 products 和 weiiManagement。
- 規則不需要填入 UID；使用 Firebase Console 管理核准清單即可。
- 發布後，先用舊公用帳號開原網站，確認舊版仍能登入並看到歷史資料。若失敗，先確認 UID 及 Boolean true，暫不更新前端。

步驟 4：更新 GitHub Pages
- 將 index.html、styles.css、app.js、manifest.json 四個檔案上傳覆蓋舊網站根目錄。
- 不要上傳 firebase-rules-approval.json 到 GitHub；它只用在 Firebase 的 Rules。
- 保留原本的 logo.jpg 及其他資產。
- 等部署完成，重新整理原網址。
- 用公用帳號驗證資料正確，再開始三個新帳號的註冊。

步驟 5：三位創辦人註冊與核准
- 三位成員各自打開網站 → 註冊 → 使用自己的電子郵件與密碼。
- 登入成功會顯示「等待管理員核准」。複製 UID，私下傳給管理員。
- 在 Firebase Console → Authentication → Users 確認電子郵件及 UID 是該成員本人。不要核准陌生帳號。
- 在 Realtime Database → Data → weiiAccess 新增此 UID，值為 Boolean true。
- 新版網站將自動更新授權狀態，或按「重新確認權限」；登入後確認歷史紀錄、活動、收款功能。
- 重複三次。核准清單不由前端寫入，未核准者無法自行取得資料權限。

步驟 6：停用原公用帳號
三個自己的帳號確認可正常使用後，將 weiiAccess 中原公用帳號 UID 的值改成 Boolean false（或移除此 UID）。
再到 Authentication → Users 停用舊公用帳號，以避免繼續登入。不要刪除其他節點，也不必刪除原帳號。
如果要收回任何人的存取權限，將該 UID 的核准值改為 false 即可。

【資料處理】
- 沿用原 Firebase 專案、products 路徑、原紀錄 ID 及計價公式。
- 沒有 campaignId 的原本採購在新版顯示在「10/4-10/10 日本連線」，不自動改寫歷史資料。
- 5.0 的 活動資料、收款資料依舊使用 weiiManagement。
- 新增 weiiAccess 只包含帳號 UID 與核准狀態，不儲存帳號密碼。
- 真實銀行資料只在受保護的 Firebase 資料庫管理，勿放在 GitHub 檔案中。
- 完整備份建議由 Firebase Console 匯出根節點，包括核准清單。網站內匯出的是活動、採購及收款內容。
- 5.1 不會自動匯款或連線銀行。

【驗證】
模擬 Firebase 測試已確認：三位已核准帳號共用原帳本、未核准註冊帳號不會開始讀取採購／付款資料、核准後可讀取、收回核准後停止讀取並關閉帳本畫面；5.0 活動、銀行資訊、收款計算與歷史資料保留測試也通過。
尚未登入真實 Firebase、沒有發布規則、沒有建立或停用正式帳號，也沒有修改正式 GitHub Pages。Firebase Rules 實際發布後，請確認公用帳號與新帳號權限；手機、瀏覽器實際畫面亦待驗證。
