*** Settings ***
    Documentation        验证 gateway.dbc 中 RadarMsg.ObjDistance2（目标2距离）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN RadarMsg.ObjDistance2 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 RadarMsg.ObjDistance2（目标2距离）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_083] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / RadarMsg (0x113)
    [Teardown]    Log    [TC_CAN_083] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.RadarMsg.ObjDistance2
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.RadarMsg}    ${CAN.Gateway.RadarMsg.ObjDistance2}    >= 0
    Log    CAN.Gateway.RadarMsg.ObjDistance2 断言通过: >= 0

*** Keywords ***
