import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface InviteEmailProps {
  courseName?: string;
  link?: string;
}

InviteEmail.PreviewProps = {
  courseName: "Advanced Algorithms CS401",
  link: "http://localhost:3000/course/course123?token=abc123",
} satisfies InviteEmailProps;

export default function InviteEmail({
  courseName = "Advanced Algorithms CS401",
  link = "http://localhost:3000/course/course123?token=abc123",
}: InviteEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>You&apos;ve been added to &quot;{courseName}&quot; — mark your exam availability</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Text style={logo}>Exam Availability</Text>
          </Section>

          <Section style={content}>
            <Heading style={heading}>
              You&apos;ve been added to &quot;{courseName}&quot;
            </Heading>

            <Text style={paragraph}>
              Your instructor needs to know when you&apos;re <strong>unavailable</strong> for
              exams. Please take a moment to mark the dates and times that don&apos;t
              work for you.
            </Text>

            <Section style={buttonSection}>
              <Button style={button} href={link}>
                Mark Your Availability
              </Button>
            </Section>

            <Text style={paragraph}>
              Or copy and paste this link into your browser:
            </Text>
            <Text style={linkText}>
              <Link href={link} style={linkStyle}>
                {link}
              </Link>
            </Text>
          </Section>

          <Hr style={hr} />

          <Section style={footer}>
            <Text style={footerText}>
              This link is unique to you — do not share it with others.
            </Text>
            <Text style={footerMuted}>
              If you didn&apos;t expect this email, you can safely ignore it.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const main: React.CSSProperties = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif',
};

const container: React.CSSProperties = {
  backgroundColor: "#ffffff",
  margin: "0 auto",
  maxWidth: "480px",
  borderRadius: "8px",
  overflow: "hidden",
  border: "1px solid #e5e7eb",
};

const header: React.CSSProperties = {
  backgroundColor: "#0f172a",
  padding: "24px 32px",
};

const logo: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: 600,
  margin: 0,
};

const content: React.CSSProperties = {
  padding: "32px",
};

const heading: React.CSSProperties = {
  color: "#0f172a",
  fontSize: "20px",
  fontWeight: 600,
  lineHeight: "28px",
  margin: "0 0 16px",
};

const paragraph: React.CSSProperties = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "24px",
  margin: "0 0 16px",
};

const buttonSection: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "24px 0",
};

const button: React.CSSProperties = {
  backgroundColor: "#0f172a",
  borderRadius: "6px",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "15px",
  fontWeight: 600,
  padding: "12px 32px",
  textDecoration: "none",
};

const linkText: React.CSSProperties = {
  margin: "0 0 16px",
};

const linkStyle: React.CSSProperties = {
  color: "#2563eb",
  fontSize: "13px",
  wordBreak: "break-all",
};

const hr: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "0",
};

const footer: React.CSSProperties = {
  padding: "24px 32px",
};

const footerText: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0 0 4px",
};

const footerMuted: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "18px",
  margin: 0,
};
