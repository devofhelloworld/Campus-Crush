import "dotenv/config";
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true", // env values are strings
  requireTLS: true,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const info = await transporter.sendMail({
  from: process.env.EMAIL_FROM,
  to: "sujaykumarsingh6228@gmail.com",
  subject: "Your Campus Crush code",
  text: "Your test code is 123456.",
});
console.log(info.response);