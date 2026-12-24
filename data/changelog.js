/* What's new. Newest entry FIRST. version = semver string (also the key for the unseen badge),
   date = ISO YYYY-MM-DD. Item type: feature | update | correction.
   Optional per item: href (an in-app '#/...' link) shown as "Open".
   Add an entry for every release, then bump APP_META.version in data/app-meta.js, VERSION in sw.js,
   and "Latest version" in the footer of index.html. */
window.APP_CHANGELOG = [
  {
    version: '2.15.0',
    date: '2026-12-24',
    title: 'How to Use',
    items: [
      { type: 'feature', text: 'New How to Use guide: short instructions for each part of the app, with a guided tour on the real screens. Find it in the menu and at the bottom of every page.', href: '#/how-to-use' }
    ]
  },
  {
    version: '2.14.0',
    date: '2026-12-23',
    title: 'Cleaner top bar',
    items: [
      { type: 'update', text: 'Cleaner top bar on phones, the same as the Kaplan and Stahl apps: menu, back, forward, the app name, a search button and Aa. Tap the search button to search; Cancel closes it.' },
      { type: 'update', text: 'Light, dark and match device now sit in Aa on phones, with text size and colour.' },
      { type: 'update', text: 'The banner on Home is slimmer, so the expense form sits higher.' }
    ]
  },
  {
    version: '2.13.2',
    date: '2026-12-23',
    title: 'Clear top bar on iPhone',
    items: [
      { type: 'correction', text: 'On newer iPhones the top bar could look blurred when the app was opened from the Home Screen. It now stays clear of the blurred area.' }
    ]
  },
  {
    version: '2.13.1', date: '2026-12-22', title: 'PDF reports now open the share sheet',
    items: [
      { type: 'correction', text: 'On an iPhone, the PDF report opened a screen with no way out and no share sheet. Share PDF now makes a real PDF file and opens the share sheet, so you can send it or choose Save to Files. On a computer it is saved as a download.', href: '#/tools' },
      { type: 'feature', text: 'Preview shows the report inside the app first, with a Close button always at the top.', href: '#/tools' }
    ]
  },
  {
    version: '2.13.0', date: '2026-12-22', title: 'Income gets its own screen and categories',
    items: [
      { type: 'feature', text: 'Income now has its own screen in the menu. Pick a category for each amount you receive: Salary, Payment for goods, Payment for services, Remittance, Bonus & 13th month, Allowance & honorarium, Refunds & reimbursements, Interest & investments, Rental income, Gifts, Business income, Side hustle, Government aid (ayuda), Loan received, Sale of property or Other income. The description is now optional.', href: '#/income' },
      { type: 'feature', text: 'Income by category: a pie chart on the Income screen shows where your money came from in any month.', href: '#/income' },
      { type: 'update', text: 'Income you added before this version was given a category from its description (for example “Salary” goes under Salary). The PDF report now lists each income’s category. Budget and income is now simply called Budget.' }
    ]
  },
  {
    version: '2.12.0', date: '2026-12-21', title: 'PayPal as a payment method',
    items: [
      { type: 'feature', text: 'PayPal is now one of the payment methods when you add an expense. It was added to your list once, just before Other; you can rename or remove it in Budget and income.', href: '#/budget' }
    ]
  },
  {
    version: '2.11.0',
    date: '2026-12-17',
    title: 'Save the app for offline use',
    items: [
      { type: 'feature', text: 'New Offline copy panel at the bottom of every page, under Back up your data: see whether the whole app is saved on this device, how big it is and whether an update is waiting, then download it (or remove it) in one tap. Once saved, the app opens with no signal.' }
    ]
  },
  {
    version: '2.10.0', date: '2026-12-15', title: 'Colour themes',
    items: [
      { type: 'feature', text: 'Colour themes: tap Aa to pick one of 12 colours for the app — App colour, Pocket LCD, 8-bit Red, Indigo, Pastel, Sepia, High contrast, OLED black, Ube, Mango, Jeepney and Manila Bay sunset. Each works in light and dark mode (Pocket LCD is light only, OLED black is dark only). Your choice is saved on this device and in backups.' }
    ]
  },
  {
    version: '2.9.0', date: '2026-12-12', title: 'Gadgets category',
    items: [
      { type: 'feature', text: 'New category: 📱 Gadgets, for phones, tablets, laptops, chargers and other devices. It sits next to Hobbies & Entertainment and can have its own budget.' },
      { type: 'correction', text: 'About now says “Latest version December 2026”, the same as the footer.', href: '#/about' }
    ]
  },
  {
    version: '2.8.0', date: '2026-12-06', title: 'Sidebar on more iPads, keyboard shortcuts',
    items: [
      { type: 'feature', text: 'The sidebar now stays open beside the page from 1000px wide, so the 13-inch iPad held upright and the 10.2-inch iPad held sideways get it too. On a keyboard, Ctrl+\\ (Cmd+\\ on a Mac) presses the sidebar button and / jumps to search.' },
      { type: 'correction', text: 'Full screen now stretches the page across the whole screen instead of keeping a narrow reading column, and its exit button sits in the top-right corner so it no longer covers the chapter bar.' }
    ]
  },
  {
    version: '2.7.0', date: '2026-12-06', title: 'Full screen from the sidebar button',
    items: [
      { type: 'feature', text: 'On iPad and computers the sidebar button now has a third step: press it once to hide the sidebar, again for full screen (top bar, sidebar, chapter contents and bottom tabs all hidden), and the floating button in the same corner, or Esc, brings everything back. On iPad held upright the button goes straight to full screen. Your place on the page stays put each time.' }
    ]
  },
  {
    version: '2.6.2', date: '2026-11-23', title: 'Rename a payment method',
    items: [
      { type: 'feature', text: 'Payment methods can be renamed: tap ✎ beside one in Budget and income. Expenses, recurring items and subscriptions already paid with it change to the new name too, so Insights keeps them together. A renamed GCash keeps its blue.', href: '#/budget' }
    ]
  },
  {
    version: '2.6.1', date: '2026-11-23', title: 'Subscriptions you record as expenses',
    items: [
      { type: 'correction', text: 'A subscription you record as an ordinary expense under 📺 Subscriptions now shows on the Subscriptions screen under “Found in your expenses”. Tap Track and the form fills itself in with the name, price, how you paid, monthly or yearly, and the renewal date (taken from the name when it has one, such as “till Nov 12, 2027”). Tap Not a subscription to hide it.', href: '#/subscriptions' },
      { type: 'update', text: 'When you add an expense under Subscriptions that is not tracked yet, the message at the bottom offers a Track button that takes you straight there.' }
    ]
  },
  {
    version: '2.6.0', date: '2026-11-22', title: 'Subscriptions',
    items: [
      { type: 'feature', text: 'A new Subscriptions screen in the menu. Each subscription has its price, monthly or yearly, the date it renews or expires, how it is paid, notes, and a reminder 1, 3 or 7 days ahead (or on the day). The top shows what they cost you a month and a year.', href: '#/subscriptions' },
      { type: 'feature', text: 'Auto-debit: turn it on and, on the renewal date, the payment is added to your expenses by itself and the date moves on a month or a year, with an Undo button. With it off, tap Renewed when you pay, or Let it end.', href: '#/subscriptions' },
      { type: 'feature', text: 'Reminders: subscriptions renewing or expiring soon show on Home, with a count beside Subscriptions in the menu. Add to Calendar saves the date to your phone’s Calendar, so it can notify you even when Little Garden is closed.' },
      { type: 'update', text: 'Monthly and yearly recurring expenses in the Subscriptions category moved to the new screen, set as paid by hand. Edit one to turn on auto-debit.' }
    ]
  },
  {
    version: '2.5.0', date: '2026-11-21', title: 'Seven new categories',
    items: [
      { type: 'feature', text: 'Seven new categories: ✈️ Travel and 🏠 Rent & Housing (Property & transport), ☕ Coffee & Snacks and 📺 Subscriptions (Daily living), 💇 Beauty & Grooming (Health & care), 🩺 Professional Fees and 🏛️ Taxes & Government Fees (Lifestyle & other). They appear in the entry form, filters, charts, budgets and recurring expenses. Expenses you already saved keep their category; tap Edit to move one.' }
    ]
  },
  {
    version: '2.4.2', date: '2026-11-21', title: 'Support card on Home and About',
    items: [
      { type: 'update', text: 'A “Support on Ko-fi” card now sits at the end of Home and About, as well as the link at the bottom of every page.' }
    ]
  },
  {
    version: '2.4.1', date: '2026-11-21', title: 'Support this app',
    items: [
      { type: 'update', text: 'This app stays free. If it helps you, there is now a “Support this app on Ko-fi” link at the bottom of every page.' }
    ]
  },
  {
    version: '2.4.0',
    date: '2026-11-16',
    title: 'Trips with yen, a quicker Home, and more ways to budget',
    items: [
      { type: 'feature', text: 'Trips: add a trip with its dates, its currency and your exchange rate. While you are away, new expenses join the trip on their own and you can type prices in that currency (yen, dollars, won and others). Each one is saved in pesos, so your monthly totals and budget stay right. Each trip shows its total, its daily average and its top categories.', href: '#/trips' },
      { type: 'update', text: 'On phones, Home is shorter: the entry form now waits behind a round + button at the bottom right, so your budget, recurring items and recent entries come first. After you add an expense, a short message offers Undo.' },
      { type: 'feature', text: 'Repeat an expense: tap ↻ beside a recent entry on Home, or on any entry in Transactions, to add it again for today.' },
      { type: 'update', text: 'Budget bars turn amber and say “Getting close” once 80% of a limit is used, and each bar shows about how much is left to spend per day for the rest of the month.' },
      { type: 'feature', text: 'Income now appears in the PDF report (income received, what was left, and your savings rate) and in Insights, with a new chart of income, spending and the share you kept each month.', href: '#/insights' },
      { type: 'feature', text: 'Recurring expenses can now be weekly, every 3 months or yearly, as well as monthly. Good for insurance, subscriptions and yearly dues.', href: '#/budget' },
      { type: 'feature', text: 'Your own payment methods: add a particular card or bank to the “Paid with” list, or take away the ones you never use. Expenses already saved keep the method they had.', href: '#/budget' },
      { type: 'feature', text: 'Save to Files or iCloud: a new button in Tools and backup sends your full backup to the iPhone share sheet.', href: '#/tools' },
      { type: 'update', text: 'Clothes now sits in the Health & care spending area, beside Shopping & Personal Care.' }
    ]
  },
  {
    version: '2.3.1',
    date: '2026-11-16',
    title: 'GoTyme and BDO in Pay me',
    items: [
      { type: 'update', text: 'Pay me now has GoTyme and BDO too. Banks are listed alphabetically, and each account has its own short letters on its badge.', href: '#/pay-me' }
    ]
  },
  {
    version: '2.3.0',
    date: '2026-11-16',
    title: 'Pay me, and updates that arrive on their own',
    items: [
      { type: 'feature', text: 'Pay me: save the QR codes of your GCash, Maya, MariBank, BPI, Maya Bank, UnionBank, Security Bank and Metrobank accounts, with the account name and number. Show one full screen for scanning, copy the number, or share the picture in a chat. They stay on this device and are included in your JSON backup.', href: '#/pay-me' },
      { type: 'feature', text: 'Once you have saved a QR code, Home shows a Pay me row so any code is one tap away.' },
      { type: 'correction', text: 'Updates now reach the installed app on their own. Little Garden checks for a new version each time you come back to it and refreshes itself once, never while you are typing.' }
    ]
  },
  {
    version: '2.2.0',
    date: '2026-11-16',
    title: 'Clothes and Books categories',
    items: [
      { type: 'feature', text: 'Two new categories, 👗 Clothes and 📖 Books, in the Lifestyle & other spending area. They appear in the entry form, filters, charts, budgets and recurring expenses. Expenses you already saved keep their category; tap Edit to move one.' }
    ]
  },
  {
    version: '2.1.1',
    date: '2026-11-16',
    title: 'Date boxes fit on iPhone',
    items: [
      { type: 'correction', text: 'Date and month boxes no longer spill past the edge of the card on iPhone and iPad.' }
    ]
  },
  {
    version: '2.1.0',
    date: '2026-11-16',
    title: 'Budget, recurring expenses, income, and easier entry',
    items: [
      { type: 'feature', text: 'Monthly budget: set a total, a limit for any category, or both. Home shows a progress bar for each, turning amber near the limit and red once you pass it.', href: '#/budget' },
      { type: 'feature', text: 'Recurring expenses such as rent, internet and subscriptions. Each month they wait on Home until you tap Add or Skip.', href: '#/budget' },
      { type: 'feature', text: 'Income, if you want it: record what you receive and Home shows what is left after spending.', href: '#/budget' },
      { type: 'feature', text: 'Paid with: mark an expense as Cash, GCash, Card, Bank transfer or Other. Insights has a new chart by payment method, and search finds it too.' },
      { type: 'feature', text: 'Description suggestions: start typing something you have entered before, pick it, and the category and payment method fill in.' },
      { type: 'feature', text: 'A backup reminder on Home when your last backup is more than 30 days old. Tap Later to hide it for a week.' },
      { type: 'update', text: 'On phones, Transactions are now cards, so there is no more sideways scrolling.', href: '#/transactions' },
      { type: 'update', text: 'Backups now carry your budget, recurring expenses and income along with your expenses and saved views. Older backups still restore.' }
    ]
  },
  {
    version: '2.0.0',
    date: '2026-11-16',
    title: 'New menu, a What’s new page, and a round of fixes',
    items: [
      { type: 'feature', text: 'A menu like the other apps: tap ☰ for every screen, with back and forward buttons beside it. Your phone’s back button now moves between screens instead of leaving the app.' },
      { type: 'feature', text: 'Search from the top bar on any screen. Results open in Transactions as you type.' },
      { type: 'feature', text: 'The spending calendar has its own screen, with previous and next month buttons. Tap a day to list what you spent, add an expense on that day, or open it in Transactions.', href: '#/calendar' },
      { type: 'feature', text: 'This What’s new page, and an About page with theme and text size settings.', href: '#/about' },
      { type: 'feature', text: 'Theme can now match your device, or stay light or dark. Text size (Aa) has four steps.' },
      { type: 'feature', text: 'Undo last import, in Tools and backup. Replacing all records now asks first.', href: '#/tools' },
      { type: 'feature', text: 'Delete a saved view you no longer need. Backups now include your saved views.' },
      { type: 'correction', text: 'Edit now opens the expense in the form. Before, it filled the form on Home while you stayed on Transactions, so nothing seemed to happen.' },
      { type: 'correction', text: 'Tapping a chart slice, a top expense, a trend label or a heatmap day now opens Transactions with the matching entries.' },
      { type: 'correction', text: 'One damaged record can no longer hide every expense when the app opens. Damaged records are skipped and a safety copy of the original data is kept.' },
      { type: 'correction', text: 'The Healthcare saved view now shows only Medications & Healthcare. It used to include Pets and Shopping & Personal Care.' },
      { type: 'correction', text: 'Home always shows the current month. It used to follow the month picked in Insights.' },
      { type: 'correction', text: 'The monthly PDF chart now adds up every day, in weeks. It used to show only days 1, 5, 10, 15 and so on.' },
      { type: 'correction', text: 'Year menus pick up a new year as soon as you add or import expenses from it. Impossible dates such as 31 February are refused on import.' },
      { type: 'correction', text: 'Importing the same CSV twice no longer doubles your records.' },
      { type: 'correction', text: 'Updating this app no longer clears the offline copies of the other apps on the same site.' },
      { type: 'update', text: 'A proper home screen icon on iPhone and iPad.' }
    ]
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    title: 'Little Garden opens',
    items: [
      { type: 'feature', text: 'Quick expense entry in Philippine pesos with 12 categories, monthly summary and recent transactions.' },
      { type: 'feature', text: 'Insights: category and spending-area charts, daily spending, top expenses, yearly summary, trends, heatmap, calendar, and comparison of any two periods.' },
      { type: 'feature', text: 'Transactions with search, filters, sorting and saved views.' },
      { type: 'feature', text: 'JSON and CSV backup and restore, PDF reports, dark mode, and offline use once installed.' }
    ]
  }
];
