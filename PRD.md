# Product Requirement Document (PRD)
## Purchase Request & Acquittal System

---

## 1. Overview & Objectives
The Purchase Request & Acquittal System is a web-based workflow application that automates the lifecycle of purchase requests and their subsequent financial acquittals. 
*   **Request Stage**: Requestor submits a purchase request with detailed items and supporting quotes/documents.
*   **Approval Stage**: Follows a strict multi-tier chain: Requestor -> Immediate Coordinator -> Accountant -> Treasurer.
*   **Acquittal Stage**: Once approved, the purchase is made. The Requestor submits actual receipts and costs.
*   **Acquittal Review Stage**: Accountant reviews the acquittal, then Treasurer gives final sign-off to close the request.
*   **Auditability**: Complete history logging for every state transition and comment.
*   **Testing Friendliness**: Simulation controls to switch active roles instantly without setting up multiple email logins.

---

## 2. User Roles & Permissions
The system contains four distinct user roles, simulated using a mock role selector:

| Role | Actions Permitted |
| :--- | :--- |
| **Requestor** | • Create and edit purchase requests.<br>• View status and history of their own requests.<br>• Resubmit rejected requests.<br>• Submit acquittal details (upload invoices/receipts, enter actual spend). |
| **Immediate Coordinator** | • View requests pending coordinator approval.<br>• Approve or reject initial requests with comments. |
| **Accountant** | • View requests pending accountant approval.<br>• Approve or reject initial requests with comments.<br>• View and review/approve pending acquittals with comments. |
| **Treasurer** | • View requests pending treasurer approval.<br>• Approve or reject initial requests with comments (Final Purchase Approval).<br>• View and review/approve pending acquittals (Final Acquittal Closure). |

---

## 3. Workflow State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_COORDINATOR : Submit Request
    
    PENDING_COORDINATOR --> PENDING_ACCOUNTANT : Coordinator Approves
    PENDING_COORDINATOR --> REJECTED : Coordinator Rejects
    
    PENDING_ACCOUNTANT --> PENDING_TREASURER : Accountant Approves
    PENDING_ACCOUNTANT --> REJECTED : Accountant Rejects
    
    PENDING_TREASURER --> APPROVED_FOR_PURCHASE : Treasurer Approves
    PENDING_TREASURER --> REJECTED : Treasurer Rejects
    
    REJECTED --> PENDING_COORDINATOR : Requestor Resubmits
    
    APPROVED_FOR_PURCHASE --> ACQUITTAL_PENDING_ACCOUNTANT : Requestor Submits Receipts & Actual Cost
    
    ACQUITTAL_PENDING_ACCOUNTANT --> ACQUITTAL_PENDING_TREASURER : Accountant Approves Acquittal
    ACQUITTAL_PENDING_ACCOUNTANT --> ACQUITTAL_REJECTED : Accountant Rejects Acquittal
    
    ACQUITTAL_PENDING_TREASURER --> ACQUITTAL_CLOSED : Treasurer Approves (Close)
    ACQUITTAL_PENDING_TREASURER --> ACQUITTAL_REJECTED : Treasurer Rejects Acquittal
    
    ACQUITTAL_REJECTED --> ACQUITTAL_PENDING_ACCOUNTANT : Requestor Resubmits Acquittal
```

---

## 4. Technical Requirements

### 4.1 Technology Stack
*   **Frontend**: React (using Vite as the build tool), Single Page Application (SPA).
*   **Styling**: Premium Vanilla CSS focusing on layout, styling variables, animations, and dark mode.
*   **Backend**: Node.js with Express.js framework.
*   **Database**: SQLite (`better-sqlite3` or `sqlite3`) file-based SQL store.
*   **File Uploads**: `multer` middleware for processing and storing quotes/receipts locally.
*   **PDF Generation**: Frontend HTML-to-PDF or simple backend template printing (e.g. standard PDF library or printable window layout).

---

## 5. Database Schema

The database will consist of the following tables:

### `users`
*   `id` (INTEGER, Primary Key)
*   `username` (TEXT, Unique)
*   `role` (TEXT) - `'Requestor'`, `'Coordinator'`, `'Accountant'`, `'Treasurer'`
*   `name` (TEXT)

### `purchase_requests`
*   `id` (INTEGER, Primary Key)
*   `title` (TEXT)
*   `description` (TEXT)
*   `requestor_id` (INTEGER, Foreign Key referencing `users.id`)
*   `status` (TEXT) - `PENDING_COORDINATOR`, `PENDING_ACCOUNTANT`, etc.
*   `total_estimated_amount` (REAL)
*   `total_actual_amount` (REAL, Nullable)
*   `created_at` (TIMESTAMP)
*   `updated_at` (TIMESTAMP)

### `request_items`
*   `id` (INTEGER, Primary Key)
*   `request_id` (INTEGER, Foreign Key referencing `purchase_requests.id`)
*   `item_name` (TEXT)
*   `quantity` (INTEGER)
*   `estimated_unit_price` (REAL)
*   `total_price` (REAL)

### `attachments`
*   `id` (INTEGER, Primary Key)
*   `request_id` (INTEGER, Foreign Key referencing `purchase_requests.id`)
*   `file_path` (TEXT) - Path to the saved file on the server
*   `file_name` (TEXT) - Original user-friendly file name
*   `file_type` (TEXT) - `'quote'` or `'receipt'`
*   `uploaded_at` (TIMESTAMP)

### `audit_logs`
*   `id` (INTEGER, Primary Key)
*   `request_id` (INTEGER, Foreign Key referencing `purchase_requests.id`)
*   `user_id` (INTEGER, Foreign Key referencing `users.id`)
*   `action` (TEXT) - `'CREATE'`, `'APPROVE'`, `'REJECT'`, `'SUBMIT_ACQUITTAL'`, `'CLOSE'`
*   `from_status` (TEXT)
*   `to_status` (TEXT)
*   `comments` (TEXT, Nullable)
*   `timestamp` (TIMESTAMP)

---

## 6. API Endpoints

### 6.1 Authentication/Simulation
*   `GET /api/users` - Fetch list of mock users.
*   `GET /api/users/current` - Get active simulation user (stored in session/cookie or frontend local storage).

### 6.2 Purchase Requests
*   `GET /api/requests` - Fetch all requests (filtered by user role/permissions).
*   `POST /api/requests` - Create a new request (multipart form for line items + file uploads).
*   `GET /api/requests/:id` - Fetch detailed view of a single request, including items, attachments, and logs.
*   `PUT /api/requests/:id` - Update/resubmit a rejected request.
*   `POST /api/requests/:id/action` - Approve/reject a request (body: `{ action: 'approve' | 'reject', comments: '...' }`).

### 6.3 Acquittals
*   `POST /api/requests/:id/acquittal` - Submit acquittal (multipart form for actual cost + file uploads).
*   `POST /api/requests/:id/acquittal/action` - Approve/reject acquittal (body: `{ action: 'approve' | 'reject', comments: '...' }`).

---

## 7. UI/UX Design Specifications
*   **Visual Language**: Custom CSS with CSS variables for colors, spacing, and transition speeds. We'll use a deep slate canvas `#0f172a`, a slightly lighter grey `#1e293b` for containers, dynamic indicator colors (violet/indigo for requests, emerald for approval, red/coral for rejection), and a typography stack like Inter or System-UI.
*   **Timeline Element**: Vertical timeline with icons highlighting step completions, step rejections, and step reviews.
*   **Notification Engine**: Badge indicators in the sidebar showing the number of requests requiring action by the active role.
*   **PDF Exporter**: Uses CSS `@media print` or a custom frontend layout to render a structured invoice/receipt voucher ready to print or save as PDF.
