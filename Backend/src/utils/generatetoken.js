import jwt from "jsonwebtoken";

function generatetoken(userid) {
  return jwt.sign({ userId: userid }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}
export default generatetoken

/*

JWT (JSON Web Token) is a compact token used for authentication.

When a user logs in successfully:
Server verifies credentials.
Server generates a JWT.
Client stores the token.
Client sends the token with future requests.
Server verifies the token before allowing access
*/