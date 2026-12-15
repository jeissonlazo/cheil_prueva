/** Body de `POST /api/v1/auth/register`. El rol no se envía: el backend siempre crea USER. */
export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
