import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';

/**
 * Standardized tagging strategy for the LLM Chess Game project
 */
export class TaggingStrategy {
  /**
   * Apply standard tags to all resources in a construct
   */
  public static applyStandardTags(construct: Construct, additionalTags?: Record<string, string>) {
    const appName = construct.node.tryGetContext('app-name') || 'llm-chess-game';
    const environment = construct.node.tryGetContext('environment') || 'production';
    
    const standardTags = {
      // Project identification
      Project: appName,
      Application: 'LLM Chess Game',
      Environment: environment,
      
      // Management and automation
      ManagedBy: 'AWS CDK',
      DeployedBy: 'GitHub Actions',
      
      // Cost allocation
      CostCenter: 'Development',
      Owner: 'Development Team',
      
      // Compliance and governance
      DataClassification: 'Internal',
      BackupRequired: 'true',
      
      // Operational
      MonitoringEnabled: 'true',
      AutoShutdown: environment === 'development' ? 'true' : 'false',
      
      // Versioning
      CDKVersion: cdk.VERSION || '2.x.x',
      DeploymentDate: new Date().toISOString().split('T')[0], // YYYY-MM-DD
      
      ...additionalTags
    };

    // Apply tags to the construct (filter out empty values)
    Object.entries(standardTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Apply cost optimization tags
   */
  public static applyCostOptimizationTags(construct: Construct) {
    const environment = construct.node.tryGetContext('environment') || 'production';
    
    const costTags = {
      // Cost optimization
      'cost:optimization': 'enabled',
      'cost:auto-scaling': 'true',
      'cost:billing-mode': 'on-demand',
      'cost:retention-policy': 'applied',
      'cost:center': 'Development',
      'cost:budget': 'personal-project',
      'cost:allocation': 'llm-chess-game',
      
      // Resource lifecycle
      'lifecycle:auto-cleanup': 'enabled',
      'lifecycle:retention-days': '30',
      'lifecycle:backup-required': 'true',
      'lifecycle:environment': environment,
      'lifecycle:auto-shutdown': environment === 'development' ? 'enabled' : 'disabled',
    };

    Object.entries(costTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Apply security and compliance tags
   */
  public static applySecurityTags(construct: Construct) {
    const securityTags = {
      // Security
      'security:encryption': 'enabled',
      'security:access-control': 'iam-roles',
      'security:network': 'https-only',
      
      // Compliance
      'compliance:data-residency': 'us-east-1',
      'compliance:audit-logging': 'enabled',
    };

    Object.entries(securityTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Apply monitoring and observability tags
   */
  public static applyMonitoringTags(construct: Construct) {
    const monitoringTags = {
      // Monitoring
      'monitoring:cloudwatch': 'enabled',
      'monitoring:alarms': 'configured',
      'monitoring:dashboard': 'available',
      'monitoring:log-retention': '30-days',
      
      // Alerting
      'alerting:sns': 'configured',
      'alerting:critical': 'enabled',
    };

    Object.entries(monitoringTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Apply resource lifecycle management tags
   */
  public static applyLifecycleManagementTags(construct: Construct, lifecycleConfig?: {
    retentionDays?: number;
    backupRequired?: boolean;
    autoCleanup?: boolean;
    shutdownSchedule?: string;
  }) {
    const environment = construct.node.tryGetContext('environment') || 'production';
    const config = {
      retentionDays: 30,
      backupRequired: true,
      autoCleanup: true,
      shutdownSchedule: environment === 'development' ? 'nightly' : 'none',
      ...lifecycleConfig
    };

    const lifecycleTags = {
      'lifecycle:retention-days': config.retentionDays.toString(),
      'lifecycle:backup-required': config.backupRequired.toString(),
      'lifecycle:auto-cleanup': config.autoCleanup.toString(),
      'lifecycle:shutdown-schedule': config.shutdownSchedule,
      'lifecycle:created-date': new Date().toISOString().split('T')[0],
      'lifecycle:review-date': new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 90 days from now
    };

    Object.entries(lifecycleTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Apply comprehensive cost allocation tags for billing
   */
  public static applyCostAllocationTags(construct: Construct, costConfig?: {
    department?: string;
    project?: string;
    team?: string;
    budget?: string;
  }) {
    const appName = construct.node.tryGetContext('app-name') || 'llm-chess-game';
    const environment = construct.node.tryGetContext('environment') || 'production';
    
    const config = {
      department: 'Engineering',
      project: appName,
      team: 'Development',
      budget: 'personal-project',
      ...costConfig
    };

    const costAllocationTags = {
      // AWS Cost Categories
      'aws:cost-center': config.department,
      'aws:project': config.project,
      'aws:team': config.team,
      'aws:environment': environment,
      
      // Custom cost allocation
      'billing:department': config.department,
      'billing:project': config.project,
      'billing:team': config.team,
      'billing:budget': config.budget,
      'billing:cost-tracking': 'enabled',
      'billing:monthly-review': 'required',
    };

    Object.entries(costAllocationTags).forEach(([key, value]) => {
      if (value && value.toString().trim() !== '') {
        cdk.Tags.of(construct).add(key, value.toString());
      }
    });
  }

  /**
   * Get recommended tags for different resource types
   */
  public static getResourceTypeTags(resourceType: 'database' | 'compute' | 'storage' | 'network' | 'security' | 'monitoring') {
    const resourceTypeTags: Record<string, Record<string, string>> = {
      database: {
        'resource:type': 'database',
        'resource:service': 'dynamodb',
        'resource:backup': 'point-in-time-recovery',
        'resource:scaling': 'on-demand',
      },
      compute: {
        'resource:type': 'compute',
        'resource:service': 'app-runner',
        'resource:scaling': 'auto',
        'resource:container': 'enabled',
      },
      storage: {
        'resource:type': 'storage',
        'resource:service': 'ecr',
        'resource:lifecycle': 'managed',
        'resource:encryption': 'enabled',
      },
      network: {
        'resource:type': 'network',
        'resource:protocol': 'https',
        'resource:access': 'public',
      },
      security: {
        'resource:type': 'security',
        'resource:service': 'iam',
        'resource:principle': 'least-privilege',
      },
      monitoring: {
        'resource:type': 'monitoring',
        'resource:service': 'cloudwatch',
        'resource:retention': '30-days',
      },
    };

    return resourceTypeTags[resourceType] || {};
  }
}