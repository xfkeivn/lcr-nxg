*** Settings ***
    Documentation        验证 gateway.dbc 中 ADASMsg.FCWLevel（前碰撞预警等级）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ADASMsg.FCWLevel 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ADASMsg.FCWLevel（前碰撞预警等级）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_040] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ADASMsg (0x108)
    [Teardown]    Log    [TC_CAN_040] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ADASMsg.FCWLevel
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ADASMsg}    ${CAN.Gateway.ADASMsg.FCWLevel}    >= 0
    Log    CAN.Gateway.ADASMsg.FCWLevel 断言通过: >= 0

*** Keywords ***
