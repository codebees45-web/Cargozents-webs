import api from './api';

export async function createComplaint(payload) {
  const { data } = await api.post('/complaints', payload);
  if (!data.success) throw new Error(data.message);
  return data.data;
}

export async function getMyComplaints() {
  const { data } = await api.get('/complaints/my');
  if (!data.success) throw new Error(data.message);
  return data.data;
}

export async function getAllComplaints() {
  const { data } = await api.get('/complaints');
  if (!data.success) throw new Error(data.message);
  return data.data;
}

export async function updateComplaint(id, patch) {
  const { data } = await api.put(`/complaints/${id}`, patch);
  if (!data.success) throw new Error(data.message);
  return data.data;
}
