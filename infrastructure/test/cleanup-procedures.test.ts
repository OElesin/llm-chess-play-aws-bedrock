import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

describe('Cleanup Procedures', () => {
  const scriptsDir = path.join(__dirname, '..', 'scripts');
  
  beforeAll(() => {
    // Ensure we're in the right directory
    process.chdir(path.join(__dirname, '..'));
  });

  describe('Script Files', () => {
    test('destroy.sh should exist and be executable', () => {
      const scriptPath = path.join(scriptsDir, 'destroy.sh');
      expect(fs.existsSync(scriptPath)).toBe(true);
      
      const stats = fs.statSync(scriptPath);
      expect(stats.mode & parseInt('111', 8)).toBeTruthy(); // Check executable bits
    });

    test('setup-cost-monitoring.sh should exist and be executable', () => {
      const scriptPath = path.join(scriptsDir, 'setup-cost-monitoring.sh');
      expect(fs.existsSync(scriptPath)).toBe(true);
      
      const stats = fs.statSync(scriptPath);
      expect(stats.mode & parseInt('111', 8)).toBeTruthy();
    });

    test('cleanup-cost-monitoring.sh should exist and be executable', () => {
      const scriptPath = path.join(scriptsDir, 'cleanup-cost-monitoring.sh');
      expect(fs.existsSync(scriptPath)).toBe(true);
      
      const stats = fs.statSync(scriptPath);
      expect(stats.mode & parseInt('111', 8)).toBeTruthy();
    });
  });

  describe('Documentation', () => {
    test('CLEANUP_PROCEDURES.md should exist', () => {
      const docPath = path.join(__dirname, '..', 'docs', 'CLEANUP_PROCEDURES.md');
      expect(fs.existsSync(docPath)).toBe(true);
    });

    test('CLEANUP_PROCEDURES.md should contain required sections', () => {
      const docPath = path.join(__dirname, '..', 'docs', 'CLEANUP_PROCEDURES.md');
      const content = fs.readFileSync(docPath, 'utf8');
      
      expect(content).toContain('# Infrastructure Cleanup Procedures');
      expect(content).toContain('## Data Backup Procedures');
      expect(content).toContain('## Cost Monitoring and Cleanup');
      expect(content).toContain('## Verification Procedures');
      expect(content).toContain('## Troubleshooting');
    });
  });

  describe('Package.json Scripts', () => {
    test('package.json should contain cleanup scripts', () => {
      const packagePath = path.join(__dirname, '..', 'package.json');
      const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
      
      expect(packageJson.scripts).toHaveProperty('destroy');
      expect(packageJson.scripts).toHaveProperty('destroy-safe');
      expect(packageJson.scripts).toHaveProperty('destroy-no-backup');
      expect(packageJson.scripts).toHaveProperty('setup-cost-monitoring');
      expect(packageJson.scripts).toHaveProperty('cleanup-cost-monitoring');
    });
  });

  describe('Script Validation', () => {
    test('destroy.sh should have proper help option', () => {
      const scriptPath = path.join(scriptsDir, 'destroy.sh');
      
      try {
        const output = execSync(`${scriptPath} --help`, { encoding: 'utf8' });
        expect(output).toContain('--skip-backup');
        expect(output).toContain('Environment Variables');
      } catch (error: any) {
        // Script might exit with non-zero code for help, check stderr
        expect(error.stdout || error.stderr).toContain('--skip-backup');
      }
    });

    test('setup-cost-monitoring.sh should have proper help option', () => {
      const scriptPath = path.join(scriptsDir, 'setup-cost-monitoring.sh');
      
      try {
        const output = execSync(`${scriptPath} --help`, { encoding: 'utf8' });
        expect(output).toContain('MONTHLY_BUDGET_LIMIT');
        expect(output).toContain('ALERT_EMAIL');
      } catch (error: any) {
        expect(error.stdout || error.stderr).toContain('MONTHLY_BUDGET_LIMIT');
      }
    });

    test('cleanup-cost-monitoring.sh should have proper help option', () => {
      const scriptPath = path.join(scriptsDir, 'cleanup-cost-monitoring.sh');
      
      try {
        const output = execSync(`${scriptPath} --help`, { encoding: 'utf8' });
        expect(output).toContain('cost monitoring resources');
      } catch (error: any) {
        expect(error.stdout || error.stderr).toContain('cost monitoring resources');
      }
    });
  });

  describe('Script Content Validation', () => {
    test('destroy.sh should contain backup functionality', () => {
      const scriptPath = path.join(scriptsDir, 'destroy.sh');
      const content = fs.readFileSync(scriptPath, 'utf8');
      
      expect(content).toContain('backup_dynamodb_tables');
      expect(content).toContain('backup_ecr_images');
      expect(content).toContain('generate_cost_report');
      expect(content).toContain('SKIP_BACKUP');
    });

    test('setup-cost-monitoring.sh should contain budget and anomaly detection', () => {
      const scriptPath = path.join(scriptsDir, 'setup-cost-monitoring.sh');
      const content = fs.readFileSync(scriptPath, 'utf8');
      
      expect(content).toContain('create_cost_budget');
      expect(content).toContain('create_anomaly_detection');
      expect(content).toContain('create_cost_dashboard');
      expect(content).toContain('aws budgets create-budget');
    });

    test('cleanup-cost-monitoring.sh should contain proper cleanup functions', () => {
      const scriptPath = path.join(scriptsDir, 'cleanup-cost-monitoring.sh');
      const content = fs.readFileSync(scriptPath, 'utf8');
      
      expect(content).toContain('delete_budget');
      expect(content).toContain('delete_anomaly_detection');
      expect(content).toContain('delete_cost_dashboard');
      expect(content).toContain('aws budgets delete-budget');
    });
  });

  describe('Error Handling', () => {
    test('scripts should have proper error handling', () => {
      const scripts = ['destroy.sh', 'setup-cost-monitoring.sh', 'cleanup-cost-monitoring.sh'];
      
      scripts.forEach(scriptName => {
        const scriptPath = path.join(scriptsDir, scriptName);
        const content = fs.readFileSync(scriptPath, 'utf8');
        
        expect(content).toContain('set -e'); // Exit on error
        expect(content).toContain('log_error'); // Error logging function
        expect(content).toContain('check_prerequisites'); // Prerequisites check
      });
    });
  });

  describe('Configuration', () => {
    test('scripts should use consistent app name and region', () => {
      const scripts = ['destroy.sh', 'setup-cost-monitoring.sh', 'cleanup-cost-monitoring.sh'];
      
      scripts.forEach(scriptName => {
        const scriptPath = path.join(scriptsDir, scriptName);
        const content = fs.readFileSync(scriptPath, 'utf8');
        
        expect(content).toContain('APP_NAME="llm-chess-game"');
        expect(content).toContain('AWS_REGION="${AWS_REGION:-us-east-1}"');
      });
    });
  });
});