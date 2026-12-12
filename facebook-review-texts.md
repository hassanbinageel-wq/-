# Shayyek — Meta App Review texts for Facebook Pages (English)

App: shayyek.sa (ID 1703468354087092) · Business: Kora Touch For Trading Est · Website: https://shayyek.sa

Use cases: «Manage everything on your Page» and «Engage with customers on Messenger from Meta».

---

## Test account and steps for the reviewer (paste in «App verification details»)

> Write the username and password in Meta's form only. Do not send them anywhere else.

```
Website: https://shayyek.sa
Username: meta_review
Password: (the password you set for this account)

The test account is on the top plan, and Facebook is turned on for it.

1. Open https://shayyek.sa and sign in with the account above.
2. Open «الربط» (Connection) in the side menu. In the «فيسبوك» (Facebook) box, press «ربط صفحة فيسبوك» (Connect Facebook Page).
3. Log in with Facebook and allow the requested permissions. Choose the Facebook Page to connect (a Page you manage, for example a test Page).
4. Back in Shayyek, the Facebook box shows the connected Page and «متصل» (Connected).
5. Open «الأتمتة» (Automation), press «أتمتة جديدة» (New automation), then choose «فيسبوك».
6. Event type «تعليقات الصفحة» (Page comments). Keyword: test. Private message: "Thanks! Here are the details". Public reply: "We sent you a message". Press «فعّل الأتمتة» (Activate).
7. From another Facebook account, comment "test" on a post of the connected Page.
   The commenter receives the private reply in Messenger, and the public reply appears under the comment.
8. Create another automation with event type «رسالة ترحيب» (Welcome message). Send a Messenger message to the Page from another account; the welcome message arrives.
9. Open «الرسائل» (Messages). Choose «ماسنجر» (Messenger). The conversation appears; type a reply and press «إرسال» (Send). It is delivered in Messenger.
10. To disconnect: «الربط» → Facebook box → «فصل» (Disconnect).

Nothing is ever sent without a person writing or commenting first. Manual replies are allowed only within 24 hours of the person's last message.
```

---

## 1) pages_show_list

**How will your app use this permission?**

Shayyek (https://shayyek.sa) lets Saudi businesses answer comments and Messenger messages on their own Facebook Page automatically.
After the business owner logs in with Facebook Login for Business, we use pages_show_list to list the Pages the person manages, so they can choose which Page to connect to Shayyek. Only the Page the person chooses is connected; we keep its name, picture and ID to show it on the «Connection» page.

**Screencast:** the owner presses «Connect Facebook Page», allows the permissions, chooses the Page from the list, and Shayyek shows the connected Page.

---

## 2) pages_manage_metadata

**How will your app use this permission?**

We use pages_manage_metadata only to subscribe our app to the connected Page's webhooks (`feed`, `messages`, `messaging_postbacks`) through `POST /{page-id}/subscribed_apps`, so Shayyek receives new comments and messages in real time. When the owner disconnects the Page, we remove the subscription (`DELETE /{page-id}/subscribed_apps`).

**Screencast:** after connecting, the Facebook box shows «استقبال التعليقات والرسائل مفعّل» (Receiving comments and messages is on). A new comment then appears in Shayyek within seconds.

---

## 3) pages_read_engagement

**How will your app use this permission?**

We use pages_read_engagement to read the connected Page's own posts (ID, text, picture, date) so the owner can choose which posts a comment automation applies to («Specific posts» in the automation steps), and to read the Page's name and picture.

**Screencast:** in a new Facebook automation, the owner chooses «منشورات محددة» (Specific posts) and the Page's latest posts appear as pictures to pick from.

---

## 4) pages_read_user_content

**How will your app use this permission?**

When someone comments on the connected Page's post, we read the comment text (received through the `feed` webhook) to check whether it contains one of the keywords the business owner set, for example "price". Comment text is used only to match the keyword at that moment. We do not store comment text.

**Screencast:** someone comments "test" on a Page post; Shayyek matches the keyword and the reply is sent. «آخر ردود فيسبوك» (Latest Facebook replies) shows the automation and the keyword, without the comment text.

---

## 5) pages_manage_engagement

**How will your app use this permission?**

When a comment matches the owner's keyword, Shayyek posts one short public reply under that comment, written by the owner (for example "We sent you the details in a message"), through `POST /{comment-id}/comments`. Each comment gets at most one reply, and each person at most one reply per automation every 24 hours.

**Screencast:** the comment "test" gets the public reply "We sent you a message" under it, from the Page.

---

## 6) pages_messaging

**How will your app use this permission?**

We use pages_messaging to answer people who contact the business first:

1. **Private reply to a comment:** one private message to the person who commented (`recipient: {comment_id}`), as allowed by Meta's private replies.
2. **Automatic Messenger replies:** when someone sends a message to the Page, Shayyek can answer with the owner's reply for a keyword, a one-time welcome message, or a menu with buttons. All of these are inside the 24-hour standard messaging window, after the person wrote first.
3. **Manual replies from the Shayyek inbox:** the business owner reads Messenger conversations in «الرسائل» (Messages) and replies within 24 hours of the person's last message.

We never send promotional or unsolicited messages, and every message sent is counted against the business's plan.

**Screencast:** (a) a comment gets the private reply in Messenger; (b) a new person messages the Page and gets the welcome message; (c) the owner replies by hand from Shayyek's inbox and the reply arrives in Messenger.

---

## Video plan (one screencast per permission, or one video covering all)

1. Sign in at shayyek.sa (show the address bar).
2. «الربط» → «ربط صفحة فيسبوك» → Facebook Login for Business → allow the permissions → choose the Page → the Page shows as connected. *(pages_show_list, pages_manage_metadata)*
3. «الأتمتة» → «أتمتة جديدة» → فيسبوك → «تعليقات الصفحة» → «منشورات محددة» (the posts appear) → keyword "test" → private message + public reply → activate. *(pages_read_engagement)*
4. On a phone with another Facebook account: comment "test" on that post. Show the public reply under the comment and the private reply in Messenger. *(pages_read_user_content, pages_manage_engagement, pages_messaging)*
5. Back in Shayyek: «آخر ردود فيسبوك» shows the reply as sent.
6. Messenger: from the other account, send "hello" to the Page → the welcome message arrives. *(pages_messaging)*
7. Shayyek «الرسائل» → «ماسنجر» → open the conversation → type a reply → it arrives in Messenger. *(pages_messaging)*
8. «الربط» → «فصل» (disconnect) to show the owner can disconnect at any time.

Tips: English subtitles or captions help the reviewer; keep each step on screen for a few seconds; do not show passwords.
