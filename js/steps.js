// What the guided tour says. tour.js does the pointing.
export const TOUR = { key: 'tuppence.v1', name: 'Tuppence', when: '#app > *', steps: [
  { on: ['.note', '.hero', '.bill'], at: '#/', title: 'Money to share out', text: 'This is money you have but haven\'t given a job yet. The aim is to get it to zero by putting all of it in envelopes.' },
  { on: ['[data-env]', '.env'], at: '#/', title: 'Envelopes', text: 'One for each thing you spend on. The big number is what\'s left. If it goes below zero, you\'ve overspent.' },
  { on: ['[data-assign]'], at: '#/', title: 'Put money in', text: 'Type how much this envelope gets this month. It comes out of the money at the top.' },
  { on: ['[data-do=fill]'], at: '#/', title: 'Fill to goals', text: 'If your envelopes have goals, this tops them all up at once.' },
  { on: ['[data-do=add]'], at: '#/', title: 'Add a payment', text: 'Each time you spend or get paid, put it in here and pick the envelope.' },
  { on: ['main'], at: '#/money', title: 'Payments', text: 'Everything in and out. You can also bring in a file from your bank.' },
  { on: ['main'], at: '#/trends', title: 'Trends', text: 'Where the money goes from month to month.' },
  { on: ['[data-do=fresh]'], at: '#/', title: 'Make it yours', text: 'You\'re looking at example money. Press this to clear it and start your own budget.' },
  { on: ['[data-do=settings]'], at: '#/', title: 'Settings', text: 'Change the currency, make a backup, or see this tour again.' },
] };
