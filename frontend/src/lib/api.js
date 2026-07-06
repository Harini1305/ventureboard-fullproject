import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
  headers: {
    'Content-Type': 'application/json'
  }
});

export const uploadPitchDeck = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const getHealth = async () => api.get('/health');
export const postChat = async (payload) => api.post('/chat', payload);
export const getReport = async () => api.get('/report');
export const getReportPdf = async (reportData) => {
  if (reportData) {
    return api.post('/report/pdf', reportData, { responseType: 'blob' });
  }
  return api.get('/report/pdf', { responseType: 'blob' });
};

export const runSimulation = async (payload) => api.post('/simulate', payload);
export const getAuditTrail = async () => api.get('/audit-trail');
export const getObservability = async () => api.get('/observability');
