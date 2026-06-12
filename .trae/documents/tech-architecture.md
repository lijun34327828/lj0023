## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层 Frontend"
        A["React SPA<br/>Vite + TailwindCSS"]
        A1["ECharts 可视化"]
        A2["React Router"]
        A3["Zustand 状态管理"]
    end
    subgraph "后端服务层 Backend (Port 8688)"
        B["Express API Server"]
        B1["数据聚合引擎"]
        B2["概率核算引擎"]
        B3["多维分析引擎"]
        B4["报表引擎"]
        B5["红冲/修正引擎"]
    end
    subgraph "数据层 Data"
        C["SQLite 数据库"]
        C1["采购入库表"]
        C2["盲盒拆盒表"]
        C3["零售售卖表"]
        C4["会员兑换表"]
        C5["损耗盘点表"]
        C6["概率配置表"]
        C7["活动配置表"]
    end
    A --> B
    A1 --> B
    B1 --> C
    B2 --> C
    B3 --> C
    B4 --> C
    B5 --> C
```

## 2. 技术说明
- 前端：React@18 + TailwindCSS@3 + Vite
- 初始化工具：Vite
- 可视化库：ECharts@5（热力图、漏斗图、分布图等全类型支持）
- 状态管理：Zustand
- 路由：React Router@6
- 后端：Express@4，运行在8688端口
- 数据库：SQLite（better-sqlite3），全量经营数据隔离存储
- Mock数据：内置种子数据生成脚本，覆盖全链路业务场景

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| / | 数据总览仪表盘 |
| /inventory | 概率库存核算 |
| /analysis | 多维经营分析 |
| /activity | 活动效果分析 |
| /reports | 可视化报表中心 |
| /adjustment | 盘点与数据修正 |

## 4. API定义

### 4.1 数据总览
```typescript
interface DashboardKPI {
  date: string;
  salesAmount: number;
  salesAmountYoy: number;
  salesAmountMom: number;
  orderCount: number;
  orderCountYoy: number;
  orderCountMom: number;
  avgPrice: number;
  avgPriceYoy: number;
  avgPriceMom: number;
  rareStock: number;
  rareStockRatio: number;
}

interface ChainLinkData {
  procurement: { quantity: number; amount: number };
  unboxing: { quantity: number; amount: number };
  retail: { quantity: number; amount: number };
  redemption: { quantity: number; amount: number };
  loss: { quantity: number; amount: number };
}

interface RareItemMonitor {
  itemName: string;
  category: string;
  currentStock: number;
  theoreticalStock: number;
  deviationRate: number;
  shipmentRatio: number;
  isWarning: boolean;
}

GET /api/dashboard/kpi        → DashboardKPI
GET /api/dashboard/chain      → ChainLinkData
GET /api/dashboard/rare       → RareItemMonitor[]
GET /api/dashboard/trend      → TrendData
```

### 4.2 概率库存核算
```typescript
interface ProbabilityConfig {
  id: number;
  categoryName: string;
  tierName: string;
  tierType: "hidden" | "rare" | "normal";
  probability: number;
  effectiveDate: string;
}

interface InventoryCalculation {
  categoryName: string;
  tierName: string;
  tierType: string;
  theoreticalStock: number;
  actualStock: number;
  deviationRate: number;
  shipmentCount: number;
  shipmentRatio: number;
  isWarning: boolean;
}

GET    /api/inventory/probability       → ProbabilityConfig[]
POST   /api/inventory/probability       → ProbabilityConfig
PUT    /api/inventory/probability/:id   → ProbabilityConfig
GET    /api/inventory/calculation       → InventoryCalculation[]
GET    /api/inventory/shipment-ratio    → ShipmentRatioData
GET    /api/inventory/warnings          → WarningItem[]
```

### 4.3 多维经营分析
```typescript
interface CrossAnalysisRequest {
  dimensions: ("timePeriod" | "shelf" | "activity" | "category")[];
  metrics: ("traffic" | "conversionRate" | "avgPrice" | "repurchaseRate")[];
  period: "day" | "week" | "month";
  compareType: "yoy" | "mom" | "proportion";
  dateRange: { start: string; end: string };
}

interface FunnelData {
  stage: string;
  value: number;
  rate: number;
}

interface HeatmapData {
  xAxis: string[];
  yAxis: string[];
  values: number[][];
}

POST /api/analysis/cross           → CrossAnalysisResult
GET  /api/analysis/traffic         → TrafficData
GET  /api/analysis/funnel          → FunnelData[]
GET  /api/analysis/avgprice        → AvgPriceDistribution
GET  /api/analysis/repurchase      → RepurchaseData
GET  /api/analysis/heatmap         → HeatmapData
```

### 4.4 活动效果分析
```typescript
interface Activity {
  id: number;
  name: string;
  type: string;
  status: "active" | "ended" | "upcoming";
  startDate: string;
  endDate: string;
  investment: number;
  revenue: number;
  roi: number;
}

GET  /api/activity/list            → Activity[]
GET  /api/activity/:id/roi         → ActivityROI
GET  /api/activity/compare         → ActivityCompareResult
```

### 4.5 报表中心
```typescript
interface ReportTemplate {
  id: number;
  name: string;
  config: object;
  createdAt: string;
}

GET    /api/reports/templates        → ReportTemplate[]
POST   /api/reports/templates        → ReportTemplate
GET    /api/reports/data             → ReportData (支持分页、多条件筛选)
GET    /api/reports/drilldown/:id    → DrillDownData
```

### 4.6 盘点与数据修正
```typescript
interface InventoryCheck {
  id: number;
  checkDate: string;
  differences: DifferenceItem[];
  redFlushStatus: boolean;
}

interface DataCorrection {
  id: number;
  targetTable: string;
  targetId: number;
  oldValue: any;
  newValue: any;
  status: "pending" | "approved" | "rejected";
  recalcStatus: "pending" | "running" | "completed";
}

GET    /api/adjustment/checks          → InventoryCheck[]
POST   /api/adjustment/checks          → InventoryCheck
GET    /api/adjustment/corrections     → DataCorrection[]
POST   /api/adjustment/corrections     → DataCorrection
PUT    /api/adjustment/corrections/:id/approve → DataCorrection
POST   /api/adjustment/recalculate     → RecalculateResult
GET    /api/adjustment/merge           → MergeResult
```

## 5. 服务架构图

```mermaid
graph LR
    A["Express Router"] --> B["Controller 层"]
    B --> C["Service 层"]
    C --> D["Repository 层"]
    D --> E["SQLite Database"]
    C --> F["核算引擎"]
    C --> G["分析引擎"]
    C --> H["报表引擎"]
    F --> D
    G --> D
    H --> D
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    PURCHASE_ORDER ||--o{ PURCHASE_ITEM : contains
    PURCHASE_ITEM }o--|| BLIND_BOX_CATEGORY : belongs_to
    BLIND_BOX_CATEGORY ||--o{ PROBABILITY_CONFIG : has
    BLIND_BOX_CATEGORY ||--o{ UNBOXING_RECORD : generates
    RETAIL_ORDER ||--o{ RETAIL_ORDER_ITEM : contains
    RETAIL_ORDER_ITEM }o--|| BLIND_BOX_CATEGORY : references
    MEMBER ||--o{ REDEMPTION_RECORD : makes
    MEMBER ||--o{ RETAIL_ORDER : places
    REDEMPTION_RECORD }o--|| BLIND_BOX_CATEGORY : redeems
    INVENTORY_CHECK ||--o{ CHECK_DIFFERENCE : records
    ACTIVITY ||--o{ RETAIL_ORDER : applies_to
    DATA_CORRECTION }o--|| INVENTORY_CHECK : corrects

    PURCHASE_ORDER {
        int id PK
        string order_no
        string supplier
        date order_date
        decimal total_amount
        string status
    }
    PURCHASE_ITEM {
        int id PK
        int order_id FK
        int category_id FK
        int quantity
        decimal unit_price
    }
    BLIND_BOX_CATEGORY {
        int id PK
        string name
        string series
        string description
    }
    PROBABILITY_CONFIG {
        int id PK
        int category_id FK
        string tier_name
        string tier_type
        decimal probability
        date effective_date
    }
    UNBOXING_RECORD {
        int id PK
        int category_id FK
        string tier_type
        int quantity
        datetime unbox_time
        string operator
    }
    RETAIL_ORDER {
        int id PK
        string order_no
        int member_id FK
        int activity_id FK
        datetime order_time
        decimal total_amount
        string channel
    }
    RETAIL_ORDER_ITEM {
        int id PK
        int order_id FK
        int category_id FK
        string tier_type
        int quantity
        decimal price
    }
    MEMBER {
        int id PK
        string name
        string phone
        string level
        date register_date
    }
    REDEMPTION_RECORD {
        int id PK
        int member_id FK
        int category_id FK
        int points_cost
        datetime redeem_time
    }
    INVENTORY_CHECK {
        int id PK
        date check_date
        string checker
        string status
    }
    CHECK_DIFFERENCE {
        int id PK
        int check_id FK
        int category_id FK
        string tier_type
        int system_qty
        int actual_qty
        int difference
        string reason
        boolean red_flush
    }
    ACTIVITY {
        int id PK
        string name
        string type
        date start_date
        date end_date
        decimal investment
        string status
    }
    DATA_CORRECTION {
        int id PK
        int check_id FK
        string target_table
        int target_id
        string old_value
        string new_value
        string status
        datetime created_at
    }
```

### 6.2 数据定义语言

```sql
CREATE TABLE purchase_order (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL UNIQUE,
    supplier TEXT NOT NULL,
    order_date DATE NOT NULL,
    total_amount DECIMAL(12,2) DEFAULT 0,
    status TEXT DEFAULT 'pending'
);

CREATE TABLE purchase_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES purchase_order(id),
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    quantity INTEGER NOT NULL DEFAULT 0,
    unit_price DECIMAL(10,2) DEFAULT 0
);

CREATE TABLE blind_box_category (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    series TEXT NOT NULL,
    description TEXT
);

CREATE TABLE probability_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    tier_name TEXT NOT NULL,
    tier_type TEXT NOT NULL CHECK(tier_type IN ('hidden','rare','normal')),
    probability DECIMAL(5,4) NOT NULL,
    effective_date DATE NOT NULL
);

CREATE TABLE unboxing_record (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    tier_type TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unbox_time DATETIME NOT NULL,
    operator TEXT
);

CREATE TABLE retail_order (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL UNIQUE,
    member_id INTEGER REFERENCES member(id),
    activity_id INTEGER REFERENCES activity(id),
    order_time DATETIME NOT NULL,
    total_amount DECIMAL(12,2) DEFAULT 0,
    channel TEXT DEFAULT 'store'
);

CREATE TABLE retail_order_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES retail_order(id),
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    tier_type TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    price DECIMAL(10,2) DEFAULT 0
);

CREATE TABLE member (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    level TEXT DEFAULT 'normal',
    register_date DATE NOT NULL
);

CREATE TABLE redemption_record (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL REFERENCES member(id),
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    points_cost INTEGER DEFAULT 0,
    redeem_time DATETIME NOT NULL
);

CREATE TABLE inventory_check (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_date DATE NOT NULL,
    checker TEXT NOT NULL,
    status TEXT DEFAULT 'pending'
);

CREATE TABLE check_difference (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_id INTEGER NOT NULL REFERENCES inventory_check(id),
    category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
    tier_type TEXT NOT NULL,
    system_qty INTEGER DEFAULT 0,
    actual_qty INTEGER DEFAULT 0,
    difference INTEGER DEFAULT 0,
    reason TEXT,
    red_flush INTEGER DEFAULT 0
);

CREATE TABLE activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    investment DECIMAL(12,2) DEFAULT 0,
    status TEXT DEFAULT 'upcoming'
);

CREATE TABLE data_correction (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_id INTEGER REFERENCES inventory_check(id),
    target_table TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    old_value TEXT,
    new_value TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_unboxing_category ON unboxing_record(category_id, tier_type);
CREATE INDEX idx_unboxing_time ON unboxing_record(unbox_time);
CREATE INDEX idx_retail_order_time ON retail_order(order_time);
CREATE INDEX idx_retail_order_member ON retail_order(member_id);
CREATE INDEX idx_retail_order_activity ON retail_order(activity_id);
CREATE INDEX idx_redemption_member ON redemption_record(member_id);
CREATE INDEX idx_redemption_time ON redemption_record(redeem_time);
CREATE INDEX idx_check_diff_check ON check_difference(check_id);
CREATE INDEX idx_correction_status ON data_correction(status);
```
