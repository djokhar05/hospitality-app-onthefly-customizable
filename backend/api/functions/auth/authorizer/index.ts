/**
 * API Gateway JWT Authorizer — validates Bearer token, returns admin context.
 */
import { verifyAccessToken, ROLE_PERMISSIONS, hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const token = event.authorizationToken?.replace('Bearer ', '');
    if (!token) {
      return generatePolicy('user', 'Deny', event.methodArn);
    }

    // Verify the JWT
    const decoded = verifyAccessToken(token);
    if (!decoded || decoded.type !== 'access') {
      return generatePolicy('user', 'Deny', event.methodArn);
    }

    // Build the IAM policy with the admin context
    const policy = generatePolicy(decoded.sub, 'Allow', event.methodArn);

    // Attach admin context to the request for downstream Lambda functions
    policy.context = {
      adminId: decoded.sub,
      email: decoded.email,
      name: decoded.name || '',
      role: decoded.role,
      permissions: JSON.stringify(decoded.permissions || ROLE_PERMISSIONS[decoded.role] || []),
    };

    return policy;
  } catch (err) {
    console.error('Authorizer error:', err);
    return generatePolicy('user', 'Deny', event.methodArn);
  }
};

function generatePolicy(principalId: string, effect: string, resource: string): any {
  return {
    principalId,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Action: 'execute-api:Invoke',
          Effect: effect,
          Resource: resource,
        },
      ],
    },
  };
}
