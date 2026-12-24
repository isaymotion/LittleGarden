/* How to Use: this app's own guide topics and tour steps. The display, offline and install topics come from js/tour.js.
   Format and writing rules: app-howto-tour skill. Test after any change: python scripts/check_howto.py <app>.
   Tours here only point: no step may add, save, import, export or delete anything. */
window.HOWTO = {
  prefix: 'little-garden-',
  shared: ['display', 'offline', 'install'],
  mayChange: ['text-size'],         // the text size the person picks in the tour is their own choice (this app names the key text-size)
  quick: ['around', 'add', 'transactions', 'budget', 'insights', 'display', 'backup'],
  topics: [   // shared: true lists a topic under The basics
    {
      id: 'add', title: 'Add an expense', summary: 'Write it down as you spend',
      body: [
        { steps: ['Open **Home**. On a phone, tap the round **+** button if the form is not showing.', 'Fill in the item, the price in pesos and the category. The date is already set to today.', 'Choose **Paid with** if you want to follow how you pay. It is optional.', 'Tap **Add expense**.'] },
        'To record the same thing again today, tap **↻** beside it in Recent transactions or in Transactions.',
        'Money coming in goes in **Income**, in the menu.'
      ],
      tour: [
        { quick: true, home: true, target: [{ sel: '#fabAdd', text: 'Tap this round button whenever you spend. It opens the form for a new expense.' }, '#expenseItem'], title: 'Add an expense', text: 'Type what you bought here, then the price and category. Add expense saves it.' },
        { home: true, target: ['#expenseCategory', '#recentTransactions'], title: 'Categories', text: 'There are 22 categories, from Groceries to Travel. The charts and budgets use them.' }
      ]
    },
    {
      id: 'transactions', title: 'Find, edit or delete an entry', summary: 'Everything you have recorded',
      body: [
        'Open **Transactions**. Search by description, date, category, notes or price, or use the menus to filter by category and month and to change the order.',
        'Each entry has its own buttons to repeat, edit or delete it.',
        'If you often use the same filters, tap **Save current view** and find it later under **Saved views**.'
      ],
      tour: [
        { quick: true, at: '#/transactions', target: '#searchInput', title: 'Find any entry', text: 'All your expenses are on this screen. Search by description, date, category or price.' },
        { at: '#/transactions', target: '#categoryFilter', title: 'Narrow the list', text: 'Filter by category here. The menus after it choose the month and the order.' },
        { at: '#/transactions', target: '#savedViewSelect', title: 'Saved views', text: 'Ready-made lists such as This month and Largest expenses, plus any you save yourself.' }
      ]
    },
    {
      id: 'budget', title: 'Set a budget and recurring bills', summary: 'Limits, rent, internet and yearly dues',
      body: [
        { steps: ['Open **Budget** from the menu.', 'Type a total for the month, a limit for any category, or both. Leave a box empty for no limit.', 'Tap **Save budget**. Home then shows how the month is going.'] },
        'Lower on the same screen, **Recurring expenses** keeps rent, internet and similar bills. When one is due it waits on Home until you tap **Add**.',
        'Streaming, apps and memberships have their own **Subscriptions** screen, with renewal dates and reminders.'
      ],
      tour: [
        { quick: true, at: '#/budget', target: '#budgetOverall', title: 'Set a monthly limit', text: 'Type a total for the month, or a limit for each category. Home shows how you are doing.' },
        { at: '#/budget', target: '#recurringItem', title: 'Bills that repeat', text: 'Add rent or internet once. When it is due, it waits on Home for you to confirm.' },
        { at: '#/subscriptions', target: '#subName', title: 'Subscriptions', text: 'Keep streaming, apps and memberships here, with the date each one renews and a reminder before it.' }
      ]
    },
    {
      id: 'insights', title: 'See where the money goes', summary: 'Charts, calendar and PDF reports',
      body: [
        'Open **Insights** and choose a month. The charts show your spending by category, by area and by payment method, then day by day. Trends and comparisons are further down.',
        '**Calendar**, in the menu, shows what you spent each day.',
        'For a report to keep or send, open **Tools and backup**, choose a week, month or year under **Export a polished PDF**, and tap **Preview** or **Share PDF**.'
      ],
      tour: [
        { quick: true, at: '#/insights', target: '.month-stepper', title: 'See your month', text: 'Choose a month to see charts by category, area and payment method, and spending for each day.' },
        { at: '#/tools', target: '#pdfPeriod', title: 'Make a PDF report', text: 'Choose a week, month or year. Share PDF makes the file on your device.' }
      ]
    },
    {
      id: 'more', title: 'Trips and Pay me', summary: 'Foreign prices and your QR codes',
      body: [
        { h: 'Trips' }, 'Open **Trips**, add the dates, the currency and the exchange rate. Expenses dated within the trip join it, and you can type prices in the local currency. They are saved in pesos.',
        { h: 'Pay me' }, 'Open **Pay me** and tap **Add** beside GCash, Maya or your bank to save your QR code picture. When someone pays you back, show it full screen or share it.',
        { note: 'Your QR codes stay on this device and are included in your JSON backup, so keep that file private.' }
      ],
      tour: [
        { at: '#/trips', target: '#tripCurrency', title: 'Spending abroad', text: 'Set the currency and rate for a trip. Prices you type in that currency are saved in pesos.' },
        { at: '#/pay-me', target: '#payMeTitle', title: 'Your QR codes', text: 'Save your GCash, Maya or bank QR code here, ready to show when someone pays you back.' }
      ]
    },
    {
      id: 'around', shared: true, title: 'Find your way around', summary: 'Menu, search, back and forward',
      body: [
        'Tap **☰** at the top left to open the menu. Every screen is listed there. On a laptop or a tablet held sideways, the menu may already be open at the left.',
        'The **search** button looks through your expenses and lists the matches in Transactions. On a keyboard, press **/** to search.',
        'The **arrows** at the top go back and forward, like in a browser.'
      ],
      tour: [
        { quick: true, home: true, target: ['#menu-btn', { sel: '#sidenav', title: 'Your menu', text: 'Every screen is listed here. The button at the top left hides it when you want more room.', look: true }, { sel: '#collapse-btn', title: 'Your menu', text: 'This button brings the menu back.', look: true }],
          title: 'Open the menu', text: 'Every screen in the app is in this menu.', act: 'Tap ☰ to open it.', try: true },
        { quick: true, panel: 'menu', target: '#sidenav a[href="#/how-to-use"]', title: 'This guide lives here', text: 'Open How to Use whenever you want this tour again, or just one part of it.' },
        { home: true, target: ['#search-btn', '.topbar .search'], title: 'Search your expenses', text: 'Search from any screen. The matches show in Transactions.' },
        { home: true, target: '.histnav', title: 'Back and forward', text: 'These arrows return you to the screen you were on.' }
      ]
    },
    {
      id: 'backup', shared: true, title: 'Back up and move to a new phone', summary: 'Your records stay on this device',
      body: [
        'Everything you record is saved **only in this browser, on this device**. It does not move to your other devices by itself, and clearing your browser data or deleting the app icon can erase it.',
        { steps: ['Scroll to the bottom of any screen and tap **Export backup**. Keep the file somewhere safe.', 'On the new phone, open the app and tap **Restore a backup**.', 'Under Restore a backup, choose **Merge with current records** or **Replace all records**, then tap **Choose file**.'] },
        { note: 'If you change your mind after importing, tap **Undo last import** in the same place.' },
        '**Export CSV**, in Tools and backup, gives you a file for a spreadsheet.'
      ],
      tour: [
        { quick: true, home: true, target: '#exportJsonBtn', title: 'Keep a backup', text: 'Your records are saved only on this device. Export a backup now and then, and always before you change phones or delete the app icon.' },
        { at: '#/tools', target: '#importMode', title: 'Restore it', text: 'On the new device, choose merge or replace here, then choose your backup file.' }
      ]
    },
    {
      id: 'updates', shared: true, title: 'Updates and problems', summary: 'Get the latest version or report an error',
      body: ['The app updates itself when you open it with internet. If something looks old or odd, close it fully and open it again, twice if needed.', '**What’s new** in the menu lists every change.', 'Found a mistake? Email **isaymotion@gmail.com** with a screenshot and a short description. Check first that the screenshot does not show anything private.']
    }
  ]
};
