import React from "react";
import { Button } from "@/components/ui/button";
import RCMSectionShell from "@/components/RCMcomponants/RCMSectionShell";
import { rcmUsers } from "@/components/RCMcomponants/rcmData";

const UsersView: React.FC = () => (
  <RCMSectionShell
    title="RCM Users"
    description="Manage users, roles, and revenue cycle access controls."
  >
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-gray-500">Team members with RCM access</p>
          <h3 className="text-2xl font-black text-gray-900 mt-2">User roster</h3>
        </div>
        <Button variant="secondary" size="sm">
          Add User
        </Button>
      </div>

      <div className="overflow-x-auto rounded-[32px] border border-gray-100 bg-white">
        <table className="min-w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 uppercase tracking-[0.15em] text-gray-500">
            <tr>
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Role</th>
              <th className="px-6 py-4">Email</th>
              <th className="px-6 py-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {rcmUsers.map((user) => (
              <tr key={user.email} className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50">
                <td className="px-6 py-4 font-semibold text-gray-900">{user.name}</td>
                <td className="px-6 py-4">{user.role}</td>
                <td className="px-6 py-4">{user.email}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${user.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>
                    {user.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </RCMSectionShell>
);

export default UsersView;
