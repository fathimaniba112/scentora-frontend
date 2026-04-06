const nodemailer = require("nodemailer");

const sendOtp = async (email, otp) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "nafeesa1090@gmail.com",
      pass: "ndsy qbmt scnw zfyc",
    },
  });

  await transporter.sendMail({
    from: '"SCENTORA" <nafeesa1090@gmail.com>',
    to: email,
    subject: "Your SCENTORA OTP",
    html: `<h2>Your OTP is <b>${otp}</b></h2><p>Valid for 5 minutes</p>`,
  });
};

module.exports = sendOtp;
