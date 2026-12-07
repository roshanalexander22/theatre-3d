// Global branding, currency, and fallback configuration for Theatre 3D.
export const MAX_TICKETS = 10; // BookMyShow standard maximum per booking transaction

export const CONFIG = {
  title: 'BookMyShow 3D · Choose your seat',
  maxTickets: MAX_TICKETS,
  event: {
    kicker: 'BOOKMYSHOW 3D EXPERIENCE',
    line: 'ENTERING AUDITORIUM',
    credit: 'BookMyShow · 3D Seat Preview',
  },
  currency: '₹',
  cats: [
    { id: 'SIGNATURE', name: 'Signature', color: '#22c38e', price: 180 },
    { id: 'ROYAL', name: 'Royal', color: '#f3c34b', price: 260 },
    { id: 'RECLINER', name: 'Recliner', color: '#e3322b', price: 450 },
  ],
  vip: {
    box: 'SKYBOX',
    label: 'ROYAL VIP · SKYBOX',
    price: 550,
  },
};

export const money = (n) => `${CONFIG.currency}${Number(n).toLocaleString('en-IN')}`;
