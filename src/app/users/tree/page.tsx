"use client";

import React, { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { User } from "@/types/user";

interface TreeNode {
  id: string;
  name: string;
  role: string;
  children: TreeNode[];
}

function buildTree(users: User[]): TreeNode[] {
  const idToNode: Record<string, TreeNode> = {};
  users.forEach((u) => {
    idToNode[u.id || u._id] = {
      id: u.id || u._id,
      name: u.name,
      role: u.role,
      children: [],
    };
  });
  const roots: TreeNode[] = [];
  users.forEach((u) => {
    const node = idToNode[u.id || u._id];
    const managerId = typeof u.managerId === "string" ? u.managerId : (u.managerId && u.managerId._id);
    if (managerId && idToNode[managerId]) {
      idToNode[managerId].children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}


function TreeNodeBox({ node }: { node: TreeNode }) {
  return (
    <div className="flex flex-col items-center">
      <div className="bg-gradient-to-br from-purple-600 to-blue-500 text-white rounded-2xl shadow-xl px-8 py-4 min-w-[160px] text-center border-4 border-purple-300 font-bold text-lg relative transition-transform hover:scale-105 hover:shadow-2xl">
        <span className="drop-shadow-lg">{node.name}</span>
        <div className="text-xs font-semibold mt-1 text-purple-100 tracking-wide uppercase">{node.role}</div>
      </div>
    </div>
  );
}

function renderEnhancedTree(node: TreeNode): React.ReactElement {
  return (
    <div className="flex flex-col items-center">
      <TreeNodeBox node={node} />
      {node.children.length > 0 && (
        <div className="flex flex-col items-center">
          {/* Animated vertical connector */}
          <div className="h-6 w-1 bg-gradient-to-b from-purple-400 to-blue-400 rounded-full animate-pulse mb-0.5" />
          <div className="flex flex-row justify-center items-start gap-12 relative">
            {/* SVG horizontal connector for multiple children */}
            {node.children.length > 1 && (
              <svg
                className="absolute top-2 left-0 right-0 w-full h-4 z-0"
                style={{ pointerEvents: 'none' }}
              >
                <line
                  x1="8" x2="100%" y1="8" y2="8"
                  stroke="#a78bfa" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray="6,4"
                />
              </svg>
            )}
            {node.children.map((child) => (
              <div key={child.id} className="flex flex-col items-center relative z-10">
                {/* Animated vertical connector for each child */}
                <div className="h-6 w-1 bg-gradient-to-b from-purple-300 to-blue-300 rounded-full animate-pulse mb-0.5" />
                {renderEnhancedTree(child)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function UserTreePage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        const res = await axios.get("/users");
        setUsers(res.data.data?.users || []);
      } catch {
        setError("Failed to load users");
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const tree = buildTree(users);
  // Find CEO node (should be only one root with role CEO)
  const ceoNode = tree.find((n) => n.role === "CEO");
  const otherRoots = tree.filter((n) => n.role !== "CEO");

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6 text-purple-500">User Hierarchy Tree</h1>
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-500">{error}</div>}
      {!loading && !error && (
        <div className="bg-white dark:bg-gray-900 rounded-xl p-4 shadow-md overflow-x-auto min-h-[500px] flex flex-col items-center">
          {tree.length === 0 ? (
            <div>No users found.</div>
          ) : ceoNode ? (
            <div className="flex flex-col items-center">
              {renderEnhancedTree(ceoNode)}
              {otherRoots.length > 0 && (
                <div className="mt-12">
                  <h2 className="text-lg font-semibold text-purple-400 mb-2">Other Roots</h2>
                  <div className="flex flex-row gap-8">
                    {otherRoots.map((root) => renderEnhancedTree(root))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-row gap-8 justify-center">
              {tree.map((root) => renderEnhancedTree(root))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
