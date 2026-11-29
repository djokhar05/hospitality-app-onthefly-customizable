import test from 'node:test';
import assert from 'node:assert/strict';

import { hasPermission, ROLE_PERMISSIONS } from '../lib/auth';
import { createAdminSchema } from '../lib/validators';

test('admin users can edit their own admin profile', () => {
  assert.equal(hasPermission('admin', 'admins:write'), true);
  assert.equal(hasPermission('admin', 'admins:manage'), false);
  assert.equal(hasPermission('super_admin', 'admins:manage'), true);
});

test('admin creation accepts additional admin profile fields', () => {
  const parsed = createAdminSchema.safeParse({
    email: 'newadmin@example.com',
    password: 'StrongPass123',
    name: 'Jane Doe',
    role: 'admin',
    gender: 'female',
    phone: '+254700000000',
    designation: 'Operations Manager',
    department: 'Operations',
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.gender, 'female');
    assert.equal(parsed.data.phone, '+254700000000');
  }
});

test('role permissions include admin management for super admins only', () => {
  assert.ok(ROLE_PERMISSIONS.super_admin.includes('admins:manage'));
  assert.ok(!ROLE_PERMISSIONS.admin.includes('admins:manage'));
});

test('admin creation allows blank optional profile fields', () => {
  const parsed = createAdminSchema.safeParse({
    email: 'newadmin@example.com',
    password: 'StrongPass123',
    name: 'Jane Doe',
    role: 'admin',
    gender: 'female',
    phone: '+254700000000',
    designation: 'Operations Manager',
    department: '',
    address: '1 Main Street',
    emergencyContactName: '',
    emergencyContactPhone: '',
    bio: '',
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.department, undefined);
    assert.equal(parsed.data.emergencyContactPhone, undefined);
    assert.equal(parsed.data.bio, undefined);
  }
});
