# Shayyek — Meta App Review texts (English)

App: shayyek.sa (ID 1703468354087092) · Business: Kora Touch For Trading Est · Website: https://shayyek.sa

---

## 1) instagram_business_basic

**How will your app use this permission?**

Shayyek (https://shayyek.sa) is a web app for Saudi businesses to automate replies on their own Instagram professional account.
We use instagram_business_basic to:

1. Identify the Instagram professional account the business owner connected through Instagram Login, and show its username, profile picture and account ID on the «Connection» page, so the owner can confirm which account is connected.
2. List the connected account's own posts and reels (ID, caption, thumbnail, permalink, timestamp) so the owner can choose which post a comment-reply campaign applies to.
3. Get the account's Instagram user ID, required for webhooks and for the Instagram Messaging API.

We only read data of the account its owner connected. The owner can disconnect at any time and request deletion of their data (https://shayyek.sa/data-deletion).

**Screencast:** `review-1-connect-instagram_business_basic.mp4`

1. The owner signs in at shayyek.sa.
2. The dashboard shows that no Instagram account is connected yet.
3. The owner opens «Connection» and taps «Connect Instagram».
4. Instagram's consent screen lists the five permissions, and the owner taps Allow.
5. Shayyek receives the callback, and the account is connected.
6. Shayyek shows the connected account: @finjan.house, its profile picture and its ID.
   Choosing one of the account's posts is shown in the comments video.

---

## 2) instagram_business_manage_comments

**How will your app use this permission?**

Businesses use Shayyek to answer comments on their own posts automatically. The owner creates a «campaign» on one of their posts with keywords (for example "price"). When someone comments with a keyword:

1. Shayyek receives the comment through the `comments` webhook field.
2. Shayyek reads the comment text to match the keyword.
3. Shayyek posts one short public reply under that comment (for example "We sent you the details in DM").
4. Shayyek sends one private reply to the commenter with the requested info (price and a link). The private reply uses instagram_business_manage_messages.

In the screencast the link is shayyek.sa because this is a test account. Real businesses put their own store or product link.

The campaign page counts how many people commented and how many received the reply. We only act on comments on the connected account's own media. We reply once per comment and limit repeats per person.

**Screencast:** `review-2-comments-instagram_business_manage_comments.mp4`

1. The owner creates a comment campaign and picks one of @finjan.house's posts. Shayyek lists the account's media.
2. The owner sets the keywords, the private-reply content with a link button, and the public reply.
3. The owner activates the campaign. Its counters show 0.
4. On a phone, another Instagram account comments the keyword.
5. Shayyek replies publicly under the comment.
6. The commenter receives the private reply with an "Open link" button.
7. On instagram.com, the comment and Shayyek's public reply appear under the post.
8. The campaign card shows 1 person, 1 delivered and a 100% delivery rate.

---

## 3) instagram_business_manage_messages

**How will your app use this permission?**

Shayyek lets a business handle Instagram Direct messages with its customers:

1. **Private reply to a comment.** When a campaign matches a comment, Shayyek sends one private reply to the commenter (Send API with recipient.comment_id). The reply contains the information the person asked for, such as a price and a link button.
2. **Inbox.** Shayyek's «Messages» page shows conversations with the connected account. The business owner reads them and sends manual replies from Shayyek. Manual replies are allowed only within the 24-hour messaging window, and Shayyek shows the time left.
3. **Story replies and mentions.** Shayyek answers story replies and story mentions in the same way, inside the messaging window.

Shayyek only messages people who contacted the business first: they commented, replied to a story or sent a message. It never sends unsolicited or promotional broadcasts. Incoming messages arrive through the `messages` and `messaging_postbacks` webhook fields.

**Screencast:** `review-3-messages-instagram_business_manage_messages.mp4`

1. On a phone, the customer's Instagram DMs show the private reply the campaign sent after the comment.
2. In Shayyek, the owner opens «Messages» and the conversation.
3. The owner sends a manual reply. It is within 24 hours of the customer's last message.
4. On the phone, the reply arrives, and the customer answers "thanks".
5. The customer's answer appears in the Shayyek inbox.

---

## 4) instagram_business_content_publish

**How will your app use this permission?**

Shayyek has a «Scheduling» calendar where a business owner plans posts, reels and stories for their own Instagram professional account.

1. The owner uploads the media and writes the caption.
2. The owner picks a date and time.
3. At that time Shayyek publishes it with the Content Publishing API: it creates a media container, then publishes it.
4. The calendar shows the status: Scheduled, Publishing, Published or Failed.

Shayyek publishes only content the owner created and scheduled, only to the account they connected, and never on its own initiative.

**Screencast:** `review-4-publish-instagram_business_content_publish.mp4`

1. The owner opens «Scheduling» and creates a post with an image and a caption.
2. The owner sets it for 11:55 PM. The computer clock shows 11:49 PM.
3. The post appears as Scheduled. The 6-minute wait was cut from the video.
4. At 11:55 Shayyek publishes it, and the status turns Published. The clock shows 11:56 PM.
5. On instagram.com, the new post is the first post on @finjan.house's profile.

---

## 5) instagram_business_manage_insights

**How will your app use this permission?**

Shayyek's «Analytics» page helps a business see how its own Instagram content performs.
Once an hour, Shayyek reads the connected account's insights from the Instagram Insights API:

- Account level: views, reach (followers and non-followers), interactions and follower changes.
- Per post, reel and story: views, reach, likes, comments, shares and saves.

Shayyek shows these numbers next to the results of the business's own comment campaigns, so the owner can see which posts bring interactions and orders.
We only read insights of the account its owner connected. We use them only to show these reports to that owner, and we never share or sell them.

**Screencast:** `review-5-insights-instagram_business_manage_insights.mp4`

1. The owner opens «Analytics».
2. The «Instagram insights» card shows the account totals: 17 views, 2 comments, and reach split into followers and non-followers.
3. «Post performance» lists each post's insights. The cold-coffee post has 10 views and 2 comments.
4. The rest of the page combines campaign results with the posts' insights.
5. On instagram.com, the same post's "View insights" shows 10 views, 2 interactions and 2 comments, the same numbers Shayyek shows.

---

## Test instructions (paste into Meta's "Test instructions" / "Reviewer instructions")

Shayyek is a web app at https://shayyek.sa. Its interface is in Arabic, so every screencast has English captions.

**Login**
- Username: `<TEST USERNAME>`
- Password: `<TEST PASSWORD>`

The test account is connected to the Instagram professional account @finjan.house, a demo coffee shop that has the Instagram Tester role.

**Main menu (right side)**
- «الأتمتة» = Campaigns
- «الجدولة» = Scheduling
- «التحليلات» = Analytics
- «الرسائل» = Messages
- «الربط» = Connection

**1. Comments and private replies** (instagram_business_manage_comments, instagram_business_manage_messages)
1. From any Instagram account, comment `price` on @finjan.house's cold-coffee post (green background, SAR 18).
2. Within about a minute, a public reply appears under the comment.
3. A private reply arrives in the commenter's DMs with the price and an "Open link" button. If the commenter does not follow @finjan.house, it is in "Message requests".
4. In Shayyek, «الأتمتة» (Campaigns) shows the campaign "تجربة" with the new person counted.

**2. Inbox** (instagram_business_manage_messages)
1. Open «الرسائل» (Messages) and the commenter's conversation.
2. Type a reply and press «إرسال» (Send). Manual replies work within 24 hours of the person's last message.

**3. Publishing** (instagram_business_content_publish)
1. Open «الجدولة» (Scheduling) and create a post with an image and a caption.
2. Choose "publish now" or a time a few minutes ahead.
3. The post appears on @finjan.house, and its status becomes "Published" (green).

**4. Insights** (instagram_business_manage_insights)
1. Open «التحليلات» (Analytics) and scroll to «إحصاءات إنستقرام» (Instagram insights) and the per-post table.
2. The numbers are collected hourly from the Insights API.

**5. Basic profile** (instagram_business_basic)
«الربط» (Connection) shows the connected account's username, picture and ID. The campaign editor lists the account's posts.

Privacy policy: https://shayyek.sa/privacy · Terms: https://shayyek.sa/terms · Data deletion: https://shayyek.sa/data-deletion

---

## 6) Human Agent (feature)

**How will your app use this feature?**

Shayyek is a web app (https://shayyek.sa) that helps Saudi businesses answer their customers on their own Instagram professional account. Its «الرسائل» (Messages) page is a shared inbox. The business owner and their staff read the conversations there and answer customers by hand.

Small businesses often cannot answer every customer within 24 hours. For example, a customer writes on a Thursday night that an order has not arrived, and staff only see it on Saturday. We use the Human Agent tag so that a real person can still answer that customer within 7 days of the customer's last message.

How it works in Shayyek:

1. **Only manual replies.** The tag is added only to a message a person types and sends from the inbox. Automated replies (comment replies, story replies, menus) never use it. They stay inside the standard 24-hour window.
2. **Only within 7 days.** Between 24 hours and 7 days after the customer's last message, the reply box shows a warning: "Customer service only — no offers or promotions". The reply is sent with `messaging_type: MESSAGE_TAG` and `tag: HUMAN_AGENT`. After 7 days, the reply box closes, and the business can answer only if the customer writes again.
3. **Customer service only.** The warning tells staff not to send promotions with the tag, and our terms of service forbid it. Each tagged reply is recorded in an audit log with the staff member who sent it.
4. **Off by default.** The feature is switched off across the service until Meta approves it.

The customer sees an ordinary message from the business. Nothing changes for them.

**Screencast:** `review-6-human-agent.mp4`

1. On a phone, a customer's Instagram account sends a message to the business account. The phone shows the date and time.
2. More than 24 hours later, the owner opens «الرسائل» (Messages) in Shayyek. The conversation shows "Manual reply only · time left", and the reply box shows the customer-service warning.
3. The owner types a customer-service answer, for example about the order's delivery, and presses «إرسال» (Send).
4. On the customer's phone, the reply arrives as a normal message.
5. A conversation older than 7 days shows that replying is closed.

**Reviewer instructions (add to the general instructions above)**

**6. Human Agent** (Human Agent feature)
1. Open «الرسائل» (Messages) and the conversation marked "● رد يدوي لخدمة العميل" (manual customer-service reply). Its last message from the customer is more than 24 hours old.
2. Type a reply and press «إرسال» (Send). Shayyek sends it with the HUMAN_AGENT tag, and it arrives on the customer's Instagram.
