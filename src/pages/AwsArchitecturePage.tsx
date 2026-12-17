import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Check,
  Cloud,
  Copy,
  Cpu,
  Database,
  HardDrive,
  KeyRound,
  Layers,
  Server,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';

export function AwsArchitecturePage() {
  const { capabilities } = useAuth();
  const [copied, setCopied] = useState(false);

  const deployCmd = 'sam build -t infrastructure/template.yaml && sam deploy --guided';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(deployCmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const services = [
    {
      name: 'Amazon Cognito + Google Sign-In',
      role: 'Identity & Federation',
      detail:
        'Supports Google OAuth popup sign-in verified via token validation plus Amazon Cognito User Pool (USER_PASSWORD_AUTH) when configured.',
      active: Boolean(capabilities?.cognitoConfigured),
      fallback: 'Google Sign-In Live · Cognito Local Fallback',
      icon: KeyRound,
    },
    {
      name: 'Amazon DynamoDB',
      role: 'NoSQL Operational Store',
      detail:
        '8 modeled tables (Users, Donations, Shelters, Requests, Assignments, Tracking, Notifications, ImpactLogs) via AWS SDK v3.',
      active: Boolean(capabilities?.dynamodbConfigured),
      fallback: 'Persistent Local JSON Store Active',
      icon: Database,
    },
    {
      name: 'Amazon Bedrock',
      role: 'Generative AI Explanations',
      detail:
        'Generates natural-language shelter match reasoning on top of deterministic 30/30/20/20 scoring, with Server Gemini & Rule-Based fallbacks.',
      active: Boolean(capabilities?.bedrockConfigured),
      fallback: capabilities?.geminiConfigured ? 'Server Gemini AI Active' : 'Rule-Based Engine Active',
      icon: Sparkles,
    },
    {
      name: 'Amazon S3',
      role: 'Encrypted Media Storage',
      detail:
        'Stores verified donation item photographs in a private AES-256 encrypted bucket with MIME and size validation.',
      active: Boolean(capabilities?.s3Configured),
      fallback: 'Path-Confined Local Storage Active',
      icon: HardDrive,
    },
    {
      name: 'Amazon SNS',
      role: 'Event Notifications',
      detail:
        'Publishes real-time alerts on new donations, urgent shelter requests, volunteer pickups, and QR-confirmed deliveries.',
      active: Boolean(capabilities?.snsConfigured),
      fallback: 'In-App Real-Time Notification Feed Active',
      icon: BellRing,
    },
    {
      name: 'AWS Lambda & API Gateway',
      role: 'Serverless Compute',
      detail:
        'Modular Lambda handlers in backend/lambda/ packaged with infrastructure/template.yaml SAM blueprint.',
      active: false,
      fallback: 'Express REST API Ready for SAM Deploy',
      icon: Cpu,
    },
  ];

  return (
    <DashboardLayout
      title="AWS Cloud Architecture"
      subtitle="Transparent serverless blueprint and live integration readiness for WinterCare AI."
      action={
        <Link
          to="/ai-matching"
          className="px-4 py-2 rounded-xl bg-[#3456D1] text-white text-xs font-semibold hover:bg-[#2947b8] whitespace-nowrap shrink-0"
        >
          Test AI Engine →
        </Link>
      }
    >
      {/* Architecture Flow Banner */}
      <div className="bg-[#0B1F44] text-white rounded-2xl p-6 sm:p-8 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E0EFFF]">
              <Cloud className="w-4 h-4" />
              <span>AWS Serverless Reference Implementation</span>
            </div>
            <h2 className="text-2xl font-bold mt-2">
              Amplify → API Gateway → Lambda → DynamoDB, Bedrock, S3 & SNS
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Every AWS SDK v3 client is wired cleanly on the backend. Unconfigured AWS services
              transparently report Local Demo Mode without ever faking cloud status.
            </p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-4 shrink-0">
            <div className="text-[11px] text-slate-300 mb-1.5 font-semibold">
              One-Command AWS SAM Deployment
            </div>
            <div className="flex items-center gap-2">
              <code className="font-mono text-xs text-[#E0EFFF]">{deployCmd}</code>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Copy SAM deploy command"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#16A36A]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Service Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mb-6">
        {services.map((svc) => {
          const Icon = svc.icon;
          return (
            <div
              key={svc.name}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E0EFFF] text-[#3456D1] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      svc.active ? 'text-[#16A36A]' : 'text-[#3456D1]'
                    }`}
                  >
                    {svc.active ? 'AWS Connected' : svc.fallback}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0B1F44]">{svc.name}</h3>
                <p className="text-xs font-medium text-slate-500 mt-0.5">{svc.role}</p>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">{svc.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Infrastructure Files Summary */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-4 h-4 text-[#3456D1]" />
          <h3 className="text-base font-bold text-[#0B1F44]">Included Cloud & IaC Artifacts</h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            {
              file: 'infrastructure/template.yaml',
              desc: 'AWS SAM template for Cognito, API Gateway, 8 DynamoDB tables, S3, SNS, and Lambda.',
            },
            {
              file: 'infrastructure/amplify.yml',
              desc: 'AWS Amplify CI/CD build configuration for React + Vite frontend deployment.',
            },
            {
              file: 'backend/lambda/aiMatchingHandler.ts',
              desc: 'Serverless Lambda handler scanning DynamoDB and calling Amazon Bedrock.',
            },
            {
              file: 'backend/lambda/notificationHandler.ts',
              desc: 'Serverless Lambda handler publishing alerts to Amazon SNS topics.',
            },
          ].map((item) => (
            <div key={item.file} className="p-4 rounded-xl bg-[#F4F7FF] border border-slate-200/70">
              <div className="flex items-center gap-1.5 font-mono font-semibold text-[#0B1F44]">
                <Server className="w-3.5 h-3.5 text-[#3456D1] shrink-0" />
                <span className="truncate">{item.file}</span>
              </div>
              <p className="text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
