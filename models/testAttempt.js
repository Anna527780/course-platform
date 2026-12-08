"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class TestAttempt extends Model {
    static associate(models) {
      TestAttempt.belongsTo(models.Enrollment, { foreignKey: "enrollmentId", as: "enrollment" });
      TestAttempt.belongsTo(models.Test, { foreignKey: "testId", as: "test" });
      TestAttempt.hasMany(models.AttemptAnswer, { foreignKey: "attemptId", as: "answers", onDelete: "CASCADE" });
    }
  }

  TestAttempt.init({
    enrollmentId: { type: DataTypes.INTEGER, allowNull: false },
    testId: { type: DataTypes.INTEGER, allowNull: false },
    score: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    maxScore: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    percentage: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    passed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    startedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    completedAt: { type: DataTypes.DATE, allowNull: true }
  }, { sequelize, modelName: "TestAttempt" });

  return TestAttempt;
};
