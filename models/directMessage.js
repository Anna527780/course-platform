module.exports = (sequelize, D) => sequelize.define("DirectMessage", {
 senderId:{type:D.INTEGER,allowNull:false}, recipientId:{type:D.INTEGER,allowNull:false},
 message:{type:D.TEXT,allowNull:false}, attachment:D.JSON, sticker:D.STRING(32),
 reactions:{type:D.JSON,allowNull:false,defaultValue:[]}, isRead:{type:D.BOOLEAN,allowNull:false,defaultValue:false}
},{indexes:[{fields:["senderId","recipientId"]},{fields:["recipientId","isRead"]}]});