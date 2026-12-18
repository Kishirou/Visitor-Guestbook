CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('operator','admin') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  failed_logins INT NOT NULL DEFAULT 0,
  locked_until DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE visitors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  company VARCHAR(150) NOT NULL DEFAULT '',
  phone VARCHAR(20) NULL,
  last_host VARCHAR(100) NULL,
  last_host_is_other TINYINT(1) NOT NULL DEFAULT 0,
  last_purpose VARCHAR(50) NULL,
  created_at DATETIME(3) NOT NULL,
  last_visit_at DATETIME(3) NULL,
  INDEX idx_visitors_phone (phone),
  INDEX idx_visitors_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visitor_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  device VARCHAR(60) NULL,
  created_at DATETIME(3) NOT NULL,
  last_seen_at DATETIME(3) NOT NULL,
  FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE invitations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  company VARCHAR(150) NOT NULL DEFAULT '',
  email VARCHAR(254) NULL,
  phone VARCHAR(20) NULL,
  host VARCHAR(100) NOT NULL,
  purpose VARCHAR(50) NOT NULL,
  valid_from DATE NOT NULL,
  valid_to DATE NOT NULL,
  code_hash CHAR(64) NOT NULL UNIQUE,
  code_enc VARCHAR(200) NOT NULL,
  status ENUM('waiting','cancelled') NOT NULL DEFAULT 'waiting',
  created_by INT NULL,
  email_sent_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE visits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visitor_id INT NOT NULL,
  checked_in_at DATETIME(3) NOT NULL,
  host VARCHAR(100) NOT NULL,
  purpose VARCHAR(50) NOT NULL,
  people_count INT NOT NULL DEFAULT 1,
  type ENUM('self','returning','invited','operator') NOT NULL,
  entered_by INT NULL,
  entered_by_name VARCHAR(100) NULL,
  invitation_id INT NULL,
  device_id INT NULL,
  device VARCHAR(60) NULL,
  INDEX idx_visits_time (checked_in_at),
  FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE,
  FOREIGN KEY (entered_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE SET NULL,
  FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE settings (
  k VARCHAR(64) PRIMARY KEY,
  v JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
--
CREATE TABLE audit_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(40) NOT NULL,
  target VARCHAR(60) NULL,
  before_json JSON NULL,
  after_json JSON NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_audit_time (created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
