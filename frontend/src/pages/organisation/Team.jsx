import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useAuth from '../../hooks/useAuth';
import { createOrgMember, getOrgDashboard, updateOrgMember } from '../../services/orgDashboardService';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import {
  OrgPageHeader,
  OrgStatCard,
  OrgStatusBadge,
  OrgEmptyState
} from '../../components/organisation/OrgComponents';
import '../../components/organisation/orgWorkspace.css';

const Team = () => {
  const { user } = useAuth();
  const canManage = ['organisation', 'org_admin'].includes(user?.role);
  const userId = getUserCacheKey(user);
  const queryClient = useQueryClient();
  const workspaceQuery = useQuery({
    queryKey: queryKeys.private.organisationWorkspace(userId),
    queryFn: ({ signal }) => getOrgDashboard(undefined, { signal }),
    enabled: Boolean(userId && canManage),
    staleTime: 60 * 1000
  });
  const workspace = workspaceQuery.data?.data || {};
  const members = workspace.teamMembers || [];
  const staffCount = workspace.staffCount || 0;
  const traineeCount = workspace.traineeCount || 0;
  const loading = canManage && workspaceQuery.isPending;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'staff' });

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusyId('create');
    try {
      await createOrgMember(form);
      setForm({ fullName: '', email: '', password: '', role: 'staff' });
      setNotice('Team member created.');
      await queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationWorkspace(userId)
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to create team member.');
    } finally {
      setBusyId('');
    }
  };

  const handleUpdate = async (member, patch) => {
    setBusyId(member._id);
    setError('');
    setNotice('');
    try {
      await updateOrgMember(member._id, patch);
      setNotice('Team member updated.');
      await queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationWorkspace(userId)
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update team member.');
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <Loader />;
  const pageError = error || (workspaceQuery.isError
    ? workspaceQuery.error?.response?.data?.message || 'Unable to load organisation team.'
    : '');

  return (
    <div className="fh-page">
      <Navbar />
      <OrgPageHeader
        eyebrow="People and access"
        title="Organisation team"
        description="Manage organisation staff and trainee accounts within existing role permissions."
      />
      <main className="fh-container">
        {!canManage ? (
          <OrgEmptyState
            title="Team management unavailable"
            description="Only organisation administrator accounts can create or update staff and trainee accounts."
            to="/org/dashboard"
            actionLabel="Return to Dashboard"
          />
        ) : (
          <>
            {pageError && <p className="learning-alert" role="alert">{pageError}</p>}
            {notice && <p className="learning-preview-notice" role="status">{notice}</p>}
            <section className="org-stats-grid" aria-label="Team summary">
              <OrgStatCard label="Team members" value={members.length} />
              <OrgStatCard label="Staff" value={staffCount} />
              <OrgStatCard label="Trainees" value={traineeCount} />
            </section>

            <form className="org-controls" onSubmit={handleCreate}>
              <label>
                Full name
                <input required value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} />
              </label>
              <label>
                Email
                <input required type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
              </label>
              <label>
                Temporary password
                <input required type="password" minLength={6} value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} />
              </label>
              <label>
                Role
                <select value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}>
                  <option value="staff">Staff</option>
                  <option value="trainee">Trainee</option>
                </select>
              </label>
              <button type="submit" disabled={busyId === 'create'}>{busyId === 'create' ? 'Adding…' : 'Add member'}</button>
            </form>

            {members.length === 0 ? (
              <OrgEmptyState title="No team members" description="Staff and trainees created for this organisation will appear here." />
            ) : (
              <section className="org-team-grid" aria-label="Organisation team">
                {members.map((member) => (
                  <article className="org-record-card" key={member._id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <h2>{member.fullName}</h2>
                        <p>{member.email}</p>
                        <OrgStatusBadge status={member.isSuspended ? 'suspended' : member.role} />
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <select
                          aria-label={`${member.fullName} role`}
                          value={member.role}
                          disabled={busyId === member._id}
                          onChange={(event) => handleUpdate(member, { role: event.target.value })}
                        >
                          <option value="staff">Staff</option>
                          <option value="trainee">Trainee</option>
                        </select>
                        <button
                          type="button"
                          className="org-secondary-button"
                          disabled={busyId === member._id}
                          onClick={() => handleUpdate(member, { isSuspended: !member.isSuspended })}
                        >
                          {member.isSuspended ? 'Unsuspend' : 'Suspend'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Team;
