export const STATUS_META = {
  PENDING_COORDINATOR: { label: 'Pending Coordinator', tone: 'pending' },
  PENDING_ACCOUNTANT: { label: 'Pending Accountant', tone: 'pending' },
  PENDING_TREASURER: { label: 'Pending Treasurer', tone: 'pending' },
  APPROVED_FOR_PURCHASE: { label: 'Approved for Purchase', tone: 'approved' },
  REJECTED: { label: 'Rejected', tone: 'rejected' },
  ACQUITTAL_PENDING_ACCOUNTANT: { label: 'Acquittal: Pending Accountant', tone: 'pending' },
  ACQUITTAL_PENDING_TREASURER: { label: 'Acquittal: Pending Treasurer', tone: 'pending' },
  ACQUITTAL_REJECTED: { label: 'Acquittal Rejected', tone: 'rejected' },
  ACQUITTAL_CLOSED: { label: 'Closed', tone: 'closed' }
};

export const ROLE_LABELS = {
  Requestor: 'Requestor',
  Coordinator: 'Immediate Coordinator',
  Accountant: 'Accountant',
  Treasurer: 'Treasurer'
};
