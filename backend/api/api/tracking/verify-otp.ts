import handler from '../[...route]';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: `/tracking/verify-otp`,
  };
  return handler(req, res);
}
