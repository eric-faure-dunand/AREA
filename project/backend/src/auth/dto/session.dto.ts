export interface CurrentUserDto {
  id: string;
  email: string;
  username: string;
  identities: { provider: string }[];
}

export interface SessionTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface SessionDto {
  user: CurrentUserDto;
  tokens?: SessionTokensDto;
}
