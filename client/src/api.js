const BASE = '/api';

function getActiveUserId() {
  return localStorage.getItem('pmi_active_user_id');
}

async function request(method, path, { body, isMultipart, headers } = {}) {
  const userId = getActiveUserId();
  const opts = {
    method,
    headers: {
      ...(userId ? { 'x-user-id': userId } : {}),
      ...headers
    }
  };

  if (body !== undefined) {
    if (isMultipart) {
      opts.body = body;
    } else {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
  }

  const res = await fetch(`${BASE}${path}`, opts);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export const api = {
  getUsers: () => request('GET', '/users'),
  getCurrentUser: (userId) => request('GET', `/users/current?userId=${userId}`),

  getRequests: () => request('GET', '/requests'),
  getRequest: (id) => request('GET', `/requests/${id}`),
  createRequest: (formData) => request('POST', '/requests', { body: formData, isMultipart: true }),
  updateRequest: (id, formData) => request('PUT', `/requests/${id}`, { body: formData, isMultipart: true }),
  actOnRequest: (id, action, comments, signature) =>
    request('POST', `/requests/${id}/action`, { body: { action, comments, signature } }),
  submitAcquittal: (id, formData) =>
    request('POST', `/requests/${id}/acquittal`, { body: formData, isMultipart: true }),
  actOnAcquittal: (id, action, comments, signature) =>
    request('POST', `/requests/${id}/acquittal/action`, { body: { action, comments, signature } })
};

export { getActiveUserId };
