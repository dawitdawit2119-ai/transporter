# Transporter Proof of Payment List & Preview Testing Guide

## Overview
This document provides comprehensive testing scenarios and implementation guidelines for the Proof of Payment (PoP) List and Preview functionality on the Transporter platform.

## Test Environment Setup

### Prerequisites
- JWT authentication token for transporter role
- Sample ship items with uploaded proof of payment documents
- Test data covering all document statuses (PENDING, APPROVED, REJECTED)
- Various file formats (PDF, JPG, PNG)

### Test Data Preparation
```sql
-- Sample test data
INSERT INTO ship_item_document (id, ship_item_id, document_type, file_path, file_name, file_ext, status, upload_date, uploader, deleted)
VALUES 
(1, 101, 'PROOF_OF_PAYMENT', 'https://s3.amazonaws.com/bucket/pop_001.pdf', 'payment_receipt_001.pdf', 'pdf', 'PENDING', '2024-03-24 10:00:00', 'Shipper', false),
(2, 102, 'PROOF_OF_PAYMENT', 'https://s3.amazonaws.com/bucket/pop_002.jpg', 'bank_transfer_002.jpg', 'jpg', 'APPROVED', '2024-03-24 11:00:00', 'Shipper', false),
(3, 103, 'PROOF_OF_PAYMENT', 'https://s3.amazonaws.com/bucket/pop_003.png', 'mobile_payment_003.png', 'png', 'REJECTED', '2024-03-24 12:00:00', 'Shipper', false);
```

---

## 1. Document List Functionality Testing

### Test Case 1.1: List All Documents for Ship Item

**Endpoint:** `GET /api/v1/ship-item/{ship_item_id}/documents/`

**Test Steps:**
1. Send request with valid ship item ID
2. Verify response contains all documents
3. Check response structure and data types

**Expected Response (200 OK):**
```json
[
  {
    "id": 1,
    "ship_item_id": 101,
    "document_type": "PROOF_OF_PAYMENT",
    "file_path": "https://s3.amazonaws.com/bucket/pop_001.pdf",
    "file_name": "payment_receipt_001.pdf",
    "file_ext": "pdf",
    "status": "PENDING",
    "upload_date": "2024-03-24T10:00:00Z",
    "uploader": "Shipper",
    "container_id": null,
    "deleted": false
  }
]
```

**Test Script:**
```bash
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.'
```

**Validation Checklist:**
- [ ] Response status is 200
- [ ] Response is an array
- [ ] Each document has all required fields
- [ ] Data types match schema
- [ ] File URLs are accessible

---

### Test Case 1.2: Filter Documents by Status

**Endpoint:** `GET /api/v1/ship-item/{ship_item_id}/documents/?status=PENDING`

**Test Steps:**
1. Send request with status filter
2. Verify only documents with specified status are returned
3. Test with different status values

**Test Script:**
```bash
# Test PENDING filter
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/?status=PENDING" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.[] | select(.status == "PENDING")'

# Test APPROVED filter
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/?status=APPROVED" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.[] | select(.status == "APPROVED")'
```

**Validation Checklist:**
- [ ] Only documents with specified status are returned
- [ ] Empty array for status with no documents
- [ ] Case sensitivity handling
- [ ] Invalid status values handled gracefully

---

### Test Case 1.3: Filter Documents by Type

**Endpoint:** `GET /api/v1/ship-item/{ship_item_id}/documents/?document_type=PROOF_OF_PAYMENT`

**Test Steps:**
1. Send request with document type filter
2. Verify only proof of payment documents are returned
3. Test with different document types

**Test Script:**
```bash
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/?document_type=PROOF_OF_PAYMENT" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.[] | select(.document_type == "PROOF_OF_PAYMENT")'
```

**Validation Checklist:**
- [ ] Only proof of payment documents returned
- [ ] Other document types filtered correctly
- [ ] Invalid document types handled

---

### Test Case 1.4: Filter by Container ID

**Endpoint:** `GET /api/v1/ship-item/{ship_item_id}/documents/?container_id=123`

**Test Steps:**
1. Send request with container filter
2. Verify only documents for specific container are returned
3. Test with null container_id

**Test Script:**
```bash
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/?container_id=123" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.[] | select(.container_id == 123)'
```

**Validation Checklist:**
- [ ] Only container-specific documents returned
- [ ] Container ID null handling
- [ ] Non-existent container ID handling

---

## 2. Batch Document List Testing

### Test Case 2.1: Get Pending Documents Batch

**Endpoint:** `GET /api/v1/ship-item/documents/batch?status=PENDING&document_type=PROOF_OF_PAYMENT`

**Test Steps:**
1. Send request for batch pending documents
2. Verify pagination parameters work
3. Test with different limit/offset values

**Expected Response (200 OK):**
```json
{
  "documents": [
    {
      "id": 1,
      "ship_item_id": 101,
      "document_type": "PROOF_OF_PAYMENT",
      "file_path": "https://s3.amazonaws.com/bucket/pop_001.pdf",
      "file_name": "payment_receipt_001.pdf",
      "file_ext": "pdf",
      "status": "PENDING",
      "upload_date": "2024-03-24T10:00:00Z",
      "uploader": "Shipper",
      "container_id": null,
      "deleted": false,
      "ship_item": {
        "id": 101,
        "shipment_id": 201,
        "price": 50000.00,
        "currency": "ETB"
      }
    }
  ],
  "total": 25,
  "limit": 50,
  "offset": 0
}
```

**Test Script:**
```bash
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/documents/batch?status=PENDING&document_type=PROOF_OF_PAYMENT&limit=10&offset=0" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.'
```

**Validation Checklist:**
- [ ] Response contains documents array
- [ ] Total count is accurate
- [ ] Pagination works correctly
- [ ] Ship item details included
- [ ] Status and type filters applied

---

## 3. Document Preview Functionality Testing

### Test Case 3.1: Preview PDF Document

**Endpoint:** `GET /api/v1/ship-item/{ship_item_id}/documents/{document_id}`

**Test Steps:**
1. Get document details for PDF file
2. Verify file_path is accessible
3. Test PDF preview in browser

**Test Script:**
```bash
# Get document details
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/1" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.file_path'

# Test file accessibility
curl -I "$(curl -s -X GET \
  "http://localhost:8000/api/v1/ship-item/101/documents/1" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq -r '.file_path')"
```

**Validation Checklist:**
- [ ] Document details returned correctly
- [ ] File URL is accessible
- [ ] PDF file can be opened in browser
- [ ] File size is reasonable
- [ ] File content is valid

---

### Test Case 3.2: Preview Image Document

**Test Steps:**
1. Get document details for image file (JPG/PNG)
2. Verify image can be displayed
3. Test different image formats

**Test Script:**
```bash
# Test JPG preview
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/102/documents/2" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.file_path'

# Test PNG preview
curl -X GET \
  "http://localhost:8000/api/v1/ship-item/103/documents/3" \
  -H "Authorization: Bearer TRANSPORTER_JWT_TOKEN" \
  | jq '.file_path'
```

**Validation Checklist:**
- [ ] Image URLs are accessible
- [ ] JPG files display correctly
- [ ] PNG files display correctly
- [ ] Image dimensions are reasonable
- [ ] File corruption check

---

## 4. Frontend Implementation Guide

### 4.1 Document List Component

```jsx
import React, { useState, useEffect } from 'react';
import './DocumentList.css';

const DocumentList = ({ shipItemId }) => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: '',
    document_type: 'PROOF_OF_PAYMENT',
    container_id: ''
  });

  useEffect(() => {
    loadDocuments();
  }, [shipItemId, filters]);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const response = await fetch(
        `/api/v1/ship-item/${shipItemId}/documents/?${queryParams}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );

      if (!response.ok) throw new Error('Failed to load documents');
      
      const data = await response.json();
      setDocuments(data);
    } catch (error) {
      console.error('Error loading documents:', error);
      // Handle error display
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  if (loading) return <div className="loading">Loading documents...</div>;

  return (
    <div className="document-list">
      <div className="list-header">
        <h2>Proof of Payment Documents</h2>
        
        <div className="filters">
          <select 
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
          
          <input
            type="number"
            placeholder="Container ID"
            value={filters.container_id}
            onChange={(e) => handleFilterChange('container_id', e.target.value)}
          />
        </div>
      </div>

      <div className="documents-grid">
        {documents.map(doc => (
          <DocumentCard 
            key={doc.id} 
            document={doc}
            onSelect={setSelectedDocument}
          />
        ))}
      </div>

      {documents.length === 0 && (
        <div className="no-documents">
          No documents found matching your criteria.
        </div>
      )}
    </div>
  );
};

const DocumentCard = ({ document, onSelect }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING': return 'orange';
      case 'APPROVED': return 'green';
      case 'REJECTED': return 'red';
      default: return 'gray';
    }
  };

  const getFileIcon = (fileExt) => {
    switch (fileExt) {
      case 'pdf': return '📄';
      case 'jpg':
      case 'jpeg': return '🖼️';
      case 'png': return '🖼️';
      default: return '📎';
    }
  };

  return (
    <div className="document-card">
      <div className="card-header">
        <div className="file-info">
          <span className="file-icon">{getFileIcon(document.file_ext)}</span>
          <span className="file-name">{document.file_name}</span>
        </div>
        <span className={`status-badge status-${getStatusColor(document.status)}`}>
          {document.status}
        </span>
      </div>

      <div className="card-details">
        <p>Ship Item #{document.ship_item_id}</p>
        <p>Uploaded by: {document.uploader}</p>
        <p>Uploaded: {new Date(document.upload_date).toLocaleDateString()}</p>
        {document.container_id && (
          <p>Container: {document.container_id}</p>
        )}
      </div>

      <div className="card-actions">
        <button 
          className="preview-btn"
          onClick={() => onSelect(document)}
        >
          👁️ Preview
        </button>
        <a 
          href={document.file_path} 
          download 
          className="download-btn"
        >
          ⬇️ Download
        </a>
      </div>
    </div>
  );
};

export default DocumentList;
```

### 4.2 Document Preview Component

```jsx
import React, { useState } from 'react';
import './DocumentPreview.css';

const DocumentPreview = ({ document, onClose, onApprove, onReject }) => {
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectionForm, setShowRejectionForm] = useState(false);

  const handleApprove = () => {
    if (window.confirm('Are you sure you want to approve this document?')) {
      onApprove(document);
    }
  };

  const handleReject = () => {
    if (!rejectionReason.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }
    onReject(document, rejectionReason);
    setShowRejectionForm(false);
    setRejectionReason('');
  };

  const renderPreview = () => {
    if (document.file_ext === 'pdf') {
      return (
        <div className="pdf-preview">
          <iframe
            src={document.file_path}
            width="100%"
            height="600px"
            title="PDF Preview"
            onError={() => alert('Failed to load PDF preview')}
          />
        </div>
      );
    } else if (['jpg', 'jpeg', 'png'].includes(document.file_ext)) {
      return (
        <div className="image-preview">
          <img
            src={document.file_path}
            alt="Document Preview"
            onError={() => alert('Failed to load image preview')}
          />
        </div>
      );
    } else {
      return (
        <div className="unsupported-preview">
          <p>Preview not available for this file type</p>
          <a href={document.file_path} download>
            Download file to view
          </a>
        </div>
      );
    }
  };

  return (
    <div className="document-preview-modal">
      <div className="modal-overlay" onClick={onClose}></div>
      
      <div className="modal-content">
        <div className="modal-header">
          <h3>Document Preview</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="document-info">
          <div className="info-row">
            <span className="label">File Name:</span>
            <span className="value">{document.file_name}</span>
          </div>
          <div className="info-row">
            <span className="label">Status:</span>
            <span className={`status-badge status-${document.status.toLowerCase()}`}>
              {document.status}
            </span>
          </div>
          <div className="info-row">
            <span className="label">Uploaded by:</span>
            <span className="value">{document.uploader}</span>
          </div>
          <div className="info-row">
            <span className="label">Upload Date:</span>
            <span className="value">
              {new Date(document.upload_date).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="preview-container">
          {renderPreview()}
        </div>

        <div className="modal-actions">
          {document.status === 'PENDING' && (
            <>
              <button 
                className="approve-btn"
                onClick={handleApprove}
              >
                ✅ Approve
              </button>
              
              <button 
                className="reject-btn"
                onClick={() => setShowRejectionForm(true)}
              >
                ❌ Reject
              </button>
            </>
          )}
          
          <a 
            href={document.file_path} 
            download 
            className="download-btn"
          >
            ⬇️ Download
          </a>
        </div>

        {showRejectionForm && (
          <div className="rejection-form">
            <h4>Rejection Reason</h4>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Please provide a reason for rejection..."
              rows="4"
            />
            <div className="form-actions">
              <button 
                className="confirm-reject-btn"
                onClick={handleReject}
              >
                Confirm Rejection
              </button>
              <button 
                className="cancel-btn"
                onClick={() => {
                  setShowRejectionForm(false);
                  setRejectionReason('');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentPreview;
```

### 4.3 Batch Processing Dashboard

```jsx
import React, { useState, useEffect } from 'react';
import './BatchDashboard.css';

const BatchDashboard = () => {
  const [pendingDocuments, setPendingDocuments] = useState([]);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0
  });

  useEffect(() => {
    loadPendingDocuments();
    loadStats();
  }, []);

  const loadPendingDocuments = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        '/api/v1/ship-item/documents/batch?status=PENDING&document_type=PROOF_OF_PAYMENT&limit=50',
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );

      if (!response.ok) throw new Error('Failed to load documents');
      
      const data = await response.json();
      setPendingDocuments(data.documents);
    } catch (error) {
      console.error('Error loading documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const [pendingRes, approvedRes, rejectedRes] = await Promise.all([
        fetch('/api/v1/ship-item/documents/batch?status=PENDING&document_type=PROOF_OF_PAYMENT&limit=1', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        }),
        fetch('/api/v1/ship-item/documents/batch?status=APPROVED&document_type=PROOF_OF_PAYMENT&limit=1', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        }),
        fetch('/api/v1/ship-item/documents/batch?status=REJECTED&document_type=PROOF_OF_PAYMENT&limit=1', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        })
      ]);

      const [pendingData, approvedData, rejectedData] = await Promise.all([
        pendingRes.json(),
        approvedRes.json(),
        rejectedRes.json()
      ]);

      setStats({
        pending: pendingData.total,
        approved: approvedData.total,
        rejected: rejectedData.total
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleDocumentSelection = (docId) => {
    setSelectedDocuments(prev => 
      prev.includes(docId) 
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  const handleBulkApprove = async () => {
    if (selectedDocuments.length === 0) {
      alert('Please select documents to approve');
      return;
    }

    if (!window.confirm(`Approve ${selectedDocuments.length} documents?`)) {
      return;
    }

    try {
      const promises = selectedDocuments.map(doc => 
        fetch(`/api/v1/ship-item/${doc.ship_item_id}/documents/${doc.id}/status`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status: 'APPROVED' })
        })
      );

      await Promise.all(promises);
      
      alert(`Successfully approved ${selectedDocuments.length} documents`);
      setSelectedDocuments([]);
      loadPendingDocuments();
      loadStats();
    } catch (error) {
      console.error('Bulk approval failed:', error);
      alert('Bulk approval failed. Please try again.');
    }
  };

  const handleBulkReject = async () => {
    if (selectedDocuments.length === 0) {
      alert('Please select documents to reject');
      return;
    }

    const reason = prompt('Please provide a reason for rejection:');
    if (!reason) return;

    try {
      const promises = selectedDocuments.map(doc => 
        fetch(`/api/v1/ship-item/${doc.ship_item_id}/documents/${doc.id}/status`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ 
            status: 'REJECTED',
            rejection_reason: reason 
          })
        })
      );

      await Promise.all(promises);
      
      alert(`Successfully rejected ${selectedDocuments.length} documents`);
      setSelectedDocuments([]);
      loadPendingDocuments();
      loadStats();
    } catch (error) {
      console.error('Bulk rejection failed:', error);
      alert('Bulk rejection failed. Please try again.');
    }
  };

  if (loading) return <div className="loading">Loading dashboard...</div>;

  return (
    <div className="batch-dashboard">
      <div className="dashboard-header">
        <h1>Proof of Payment Review Dashboard</h1>
        
        <div className="stats-cards">
          <div className="stat-card pending">
            <h3>{stats.pending}</h3>
            <p>Pending Review</p>
          </div>
          <div className="stat-card approved">
            <h3>{stats.approved}</h3>
            <p>Approved</p>
          </div>
          <div className="stat-card rejected">
            <h3>{stats.rejected}</h3>
            <p>Rejected</p>
          </div>
        </div>
      </div>

      <div className="bulk-actions">
        <button 
          className="bulk-approve-btn"
          onClick={handleBulkApprove}
          disabled={selectedDocuments.length === 0}
        >
          ✅ Approve Selected ({selectedDocuments.length})
        </button>
        
        <button 
          className="bulk-reject-btn"
          onClick={handleBulkReject}
          disabled={selectedDocuments.length === 0}
        >
          ❌ Reject Selected ({selectedDocuments.length})
        </button>
        
        <button 
          className="refresh-btn"
          onClick={() => {
            loadPendingDocuments();
            loadStats();
          }}
        >
          🔄 Refresh
        </button>
      </div>

      <div className="documents-table">
        <table>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={selectedDocuments.length === pendingDocuments.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedDocuments(pendingDocuments.map(doc => doc));
                    } else {
                      setSelectedDocuments([]);
                    }
                  }}
                />
              </th>
              <th>Document</th>
              <th>Ship Item</th>
              <th>Uploader</th>
              <th>Upload Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pendingDocuments.map(doc => (
              <tr key={doc.id}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedDocuments.includes(doc)}
                    onChange={() => handleDocumentSelection(doc)}
                  />
                </td>
                <td>
                  <div className="document-cell">
                    <span className="file-icon">
                      {doc.file_ext === 'pdf' ? '📄' : '🖼️'}
                    </span>
                    <span className="file-name">{doc.file_name}</span>
                  </div>
                </td>
                <td>#{doc.ship_item_id}</td>
                <td>{doc.uploader}</td>
                <td>{new Date(doc.upload_date).toLocaleDateString()}</td>
                <td>
                  <button 
                    className="preview-btn"
                    onClick={() => setSelectedDocument(doc)}
                  >
                    👁️ Preview
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {pendingDocuments.length === 0 && (
          <div className="no-documents">
            No pending documents to review.
          </div>
        )}
      </div>
    </div>
  );
};

export default BatchDashboard;
```

---

## 5. CSS Styling

### 5.1 Document List Styles

```css
/* DocumentList.css */
.document-list {
  padding: 20px;
  background: #f5f5f5;
  border-radius: 8px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.filters {
  display: flex;
  gap: 10px;
}

.filters select,
.filters input {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
}

.documents-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
}

.document-card {
  background: white;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  transition: transform 0.2s;
}

.document-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0,0,0,0.15);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-icon {
  font-size: 20px;
}

.file-name {
  font-weight: 500;
  color: #333;
}

.status-badge {
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  text-transform: uppercase;
}

.status-orange { background: #fff3cd; color: #856404; }
.status-green { background: #d4edda; color: #155724; }
.status-red { background: #f8d7da; color: #721c24; }
.status-gray { background: #e2e3e5; color: #383d41; }

.card-details {
  margin-bottom: 16px;
}

.card-details p {
  margin: 4px 0;
  color: #666;
  font-size: 14px;
}

.card-actions {
  display: flex;
  gap: 8px;
}

.preview-btn,
.download-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
}

.preview-btn {
  background: #007bff;
  color: white;
}

.preview-btn:hover {
  background: #0056b3;
}

.download-btn {
  background: #28a745;
  color: white;
  text-decoration: none;
  display: inline-block;
}

.download-btn:hover {
  background: #1e7e34;
}

.no-documents {
  text-align: center;
  padding: 40px;
  color: #666;
  font-style: italic;
}

.loading {
  text-align: center;
  padding: 40px;
  color: #666;
}
```

### 5.2 Document Preview Styles

```css
/* DocumentPreview.css */
.document-preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0,0,0,0.5);
}

.modal-content {
  position: relative;
  background: white;
  border-radius: 8px;
  width: 90%;
  max-width: 1200px;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
}

.modal-header h3 {
  margin: 0;
  color: #333;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 30px;
  height: 30px;
}

.close-btn:hover {
  color: #333;
}

.document-info {
  padding: 16px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #eee;
}

.info-row {
  display: flex;
  margin-bottom: 8px;
}

.info-row:last-child {
  margin-bottom: 0;
}

.info-row .label {
  font-weight: 500;
  width: 120px;
  color: #666;
}

.info-row .value {
  color: #333;
}

.preview-container {
  flex: 1;
  overflow: auto;
  padding: 20px;
  background: #f5f5f5;
}

.pdf-preview iframe,
.image-preview img {
  width: 100%;
  height: auto;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.unsupported-preview {
  text-align: center;
  padding: 40px;
  color: #666;
}

.unsupported-preview a {
  color: #007bff;
  text-decoration: none;
}

.modal-actions {
  display: flex;
  gap: 10px;
  padding: 16px 20px;
  border-top: 1px solid #eee;
  background: white;
}

.approve-btn,
.reject-btn,
.download-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
}

.approve-btn {
  background: #28a745;
  color: white;
}

.approve-btn:hover {
  background: #1e7e34;
}

.reject-btn {
  background: #dc3545;
  color: white;
}

.reject-btn:hover {
  background: #c82333;
}

.download-btn {
  background: #007bff;
  color: white;
  text-decoration: none;
  display: inline-block;
}

.download-btn:hover {
  background: #0056b3;
}

.rejection-form {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  z-index: 1001;
  min-width: 400px;
}

.rejection-form h4 {
  margin-top: 0;
  margin-bottom: 16px;
  color: #333;
}

.rejection-form textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  resize: vertical;
  font-family: inherit;
}

.form-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
  justify-content: flex-end;
}

.confirm-reject-btn,
.cancel-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.confirm-reject-btn {
  background: #dc3545;
  color: white;
}

.cancel-btn {
  background: #6c757d;
  color: white;
}
```

---

## 6. Testing Checklist

### 6.1 Functional Testing

#### Document List
- [ ] List loads with correct documents
- [ ] Filters work (status, type, container)
- [ ] Pagination works correctly
- [ ] Empty states display properly
- [ ] Loading states show correctly
- [ ] Error handling works

#### Document Preview
- [ ] PDF documents display correctly
- [ ] Image documents display correctly
- [ ] File URLs are accessible
- [ ] Download functionality works
- [ ] Modal opens/closes correctly
- [ ] Responsive design works

#### Status Management
- [ ] Approve functionality works
- [ ] Reject functionality works
- [ ] Rejection reason validation
- [ ] Status updates reflect in UI
- [ ] Bulk operations work

### 6.2 Performance Testing

- [ ] Large document lists load quickly
- [ ] Image previews load efficiently
- [ ] PDF previews render smoothly
- [ ] Batch operations complete in reasonable time
- [ ] Memory usage is acceptable

### 6.3 Security Testing

- [ ] Authentication required for all endpoints
- [ ] Authorization checks work correctly
- [ ] File access is restricted
- [ ] SQL injection protection
- [ ] XSS protection in file names

### 6.4 Usability Testing

- [ ] Interface is intuitive
- [ ] Error messages are clear
- [ ] Loading indicators are helpful
- [ ] Responsive design works on mobile
- [ ] Keyboard navigation works

---

## 7. Automation Testing Scripts

### 7.1 API Tests

```javascript
// api-tests.js
const axios = require('axios');

const BASE_URL = 'http://localhost:8000/api/v1/ship-item';
const TOKEN = 'YOUR_TRANSPORTER_JWT_TOKEN';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': `Bearer ${TOKEN}`
  }
});

describe('Document List API', () => {
  test('should list all documents for ship item', async () => {
    const response = await api.get('/101/documents/');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.data)).toBe(true);
    expect(response.data[0]).toHaveProperty('id');
    expect(response.data[0]).toHaveProperty('file_path');
  });

  test('should filter documents by status', async () => {
    const response = await api.get('/101/documents/?status=PENDING');
    expect(response.status).toBe(200);
    response.data.forEach(doc => {
      expect(doc.status).toBe('PENDING');
    });
  });

  test('should filter documents by type', async () => {
    const response = await api.get('/101/documents/?document_type=PROOF_OF_PAYMENT');
    expect(response.status).toBe(200);
    response.data.forEach(doc => {
      expect(doc.document_type).toBe('PROOF_OF_PAYMENT');
    });
  });

  test('should get single document details', async () => {
    const response = await api.get('/101/documents/1');
    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('id', 1);
    expect(response.data).toHaveProperty('file_path');
  });
});

describe('Batch Document API', () => {
  test('should get pending documents batch', async () => {
    const response = await api.get('/documents/batch?status=PENDING&document_type=PROOF_OF_PAYMENT');
    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('documents');
    expect(response.data).toHaveProperty('total');
    expect(response.data).toHaveProperty('limit');
    expect(response.data).toHaveProperty('offset');
  });
});
```

### 7.2 Frontend Tests

```javascript
// frontend-tests.js
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DocumentList from './DocumentList';

describe('DocumentList Component', () => {
  test('renders document list correctly', async () => {
    render(<DocumentList shipItemId={101} />);
    
    await waitFor(() => {
      expect(screen.getByText('Proof of Payment Documents')).toBeInTheDocument();
    });
  });

  test('filters work correctly', async () => {
    render(<DocumentList shipItemId={101} />);
    
    const statusFilter = screen.getByLabelText('Status');
    fireEvent.change(statusFilter, { target: { value: 'PENDING' } });
    
    await waitFor(() => {
      // Verify filtered results
    });
  });

  test('document preview opens correctly', async () => {
    render(<DocumentList shipItemId={101} />);
    
    const previewButton = screen.getByText('Preview');
    fireEvent.click(previewButton);
    
    await waitFor(() => {
      expect(screen.getByText('Document Preview')).toBeInTheDocument();
    });
  });
});
```

---

## 8. Deployment Considerations

### 8.1 Environment Configuration
```env
# File upload settings
MAX_FILE_SIZE=10485760  # 10MB
ALLOWED_FILE_TYPES=pdf,jpg,jpeg,png

# S3 Configuration
AWS_S3_BUCKET=your-bucket-name
AWS_S3_REGION=us-east-1

# CDN Configuration
CDN_BASE_URL=https://your-cdn.com
```

### 8.2 Performance Optimization
- Implement caching for document lists
- Use CDN for file serving
- Optimize image previews
- Implement lazy loading for large lists

### 8.3 Monitoring
- Track document upload/download metrics
- Monitor API response times
- Log failed preview attempts
- Track user interaction patterns

---

**This comprehensive guide covers all aspects of implementing and testing the Proof of Payment List & Preview functionality for Transporters.**
