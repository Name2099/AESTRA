
require("dotenv").config();

const sendEmail = require("./utils/sendEmail");

const testEmail = async () => {
  try {
    await sendEmail({
      to: process.env.EMAIL_USER,
      subject: "AESTRA - Email Service Test",
      text: "Your AESTRA email service is working successfully!",
      html: `
        <div style="background:#141414;color:#ffffff;padding:30px;border-radius:12px;font-family:Arial,sans-serif;">
          <h1 style="color:#ff6b6b;">AESTRA.</h1>
          <p>Discover. Explore. Inspire.</p>
          <hr>
          <h2>Email Service Test</h2>
          <p>Your AESTRA email service is working successfully!</p>
          <p>You can now continue implementing password recovery.</p>
          <br>
          <p>Team AESTRA</p>
        </div>
      `,
    });

    console.log("Test completed successfully!");
  } catch (error) {
    console.error("Email test failed:", error.message);
    process.exitCode = 1;
  }
};

testEmail();
