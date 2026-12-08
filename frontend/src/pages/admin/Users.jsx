import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { resolveImageUrl } from '../../utils/imageUrl';
import { AdminFilters, AdminPagination, AdminEmptyState } from '../../components/admin/AdminComponents';

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [filterCommunity, setFilterCommunity] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const fetchUsers = async () => {
    try {
      const params = {};
      if (filterCommunity) params.communityType = filterCommunity;
      if (filterStatus) params.isActive = filterStatus;
      const res = await api.get('/admin/users', { params });
      setUsers(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [filterCommunity, filterStatus]);

  const handleDeactivate = async (id) => {
    if (!window.confirm('Deactivate this user?')) return;
    setActionLoading(id);
    try {
      await api.put(`/admin/users/${id}/deactivate`);
      fetchUsers();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReactivate = async (id) => {
    setActionLoading(id);
    try {
      await api.put(`/admin/users/${id}/reactivate`);
      fetchUsers();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <Loader />;

  const query = searchTerm.trim().toLowerCase();
  const visibleUsers = users
    .filter((user) => !query || `${user.fullName || ''} ${user.email || ''}`.toLowerCase().includes(query))
    .sort((a, b) => {
      if (sortBy === 'name') return (a.fullName || '').localeCompare(b.fullName || '');
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visibleUsers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedUsers = visibleUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      <div className="fh-section-head">
        <div>
          <h1 style={{
            fontSize: '1.5rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '4px'
          }}>
            Youth Users
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            View and manage all registered youth on SkillBridge
          </p>
        </div>
      </div>

      <div className="fh-container">

        <AdminFilters>
          <label>
            Search learners
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Name or email" />
          </label>
          <label>
            Community
            <select value={filterCommunity} onChange={(event) => { setFilterCommunity(event.target.value); setPage(1); }}>
              <option value="">All communities</option>
              <option value="refugee">Refugee</option>
              <option value="host_community">Host community</option>
            </select>
          </label>
          <label>
            Account status
            <select value={filterStatus} onChange={(event) => { setFilterStatus(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
          <button type="button" className="admin-primary-button" onClick={() => { setSearchTerm(searchInput); setPage(1); }}>Search</button>
          <label>
            Sort
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </AdminFilters>

        {pagedUsers.length === 0 ? (
          <AdminEmptyState title="No learners found" description="Try changing the search or account filters." />
        ) : (
          <div>
            {pagedUsers.map((user, i) => (
              <div key={user._id} style={{
                padding: '16px 20px',
                borderBottom: i < pagedUsers.length - 1
                  ? '1px solid var(--border-color)' : 'none',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {user.photo ? (
                    <img
                      src={resolveImageUrl(user.photo)}
                      alt={user.fullName || 'Youth'}
                      style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      background: 'var(--fb-blue)',
                      color: 'var(--text-on-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '0.76rem'
                    }}>
                      {(user.fullName || 'Y').charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div>
                    <p style={{
                      fontWeight: '600',
                      color: 'var(--text-primary)',
                      fontSize: '0.95rem',
                      marginBottom: '2px'
                    }}>
                      <Link
                        to={`/profiles/youth/${user._id}`}
                        style={{ color: 'var(--text-primary)', textDecoration: 'underline' }}
                      >
                        {user.fullName}
                      </Link>
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {user.email} · {user.communityType?.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <span className={`fh-badge fh-badge-${user.isActive ? 'active' : 'inactive'}`}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </span>

                  {user.isActive ? (
                    <Button
                      variant="outline"
                      loading={actionLoading === user._id}
                      onClick={() => handleDeactivate(user._id)}
                      style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                    >
                      Deactivate
                    </Button>
                  ) : (
                    <Button
                      loading={actionLoading === user._id}
                      onClick={() => handleReactivate(user._id)}
                      style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                    >
                      Reactivate
                    </Button>
                  )}
                  <AdminPagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Users;